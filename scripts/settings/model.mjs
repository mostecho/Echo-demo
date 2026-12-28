import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import { parse, configValue, replaceConfig } from '../config-source.mjs';
import fields, { byId } from './fields.mjs';
import { readLinks, checkLinks, validLink } from './links.mjs';
import { scanPosts } from '../content-ids.mjs';
import { readEnvironment, resolveSite } from '../site-settings.mjs';
import { commentProblems, commentSettings } from '../../src/lib/comment-settings.mjs';

function locate(src, field) {
  let node = configValue(src, field.block, field.key);
  if (!node) return;
  if (
    field.id === 'siteConfig.title' &&
    ts.isCallExpression(node) &&
    node.expression.getText(src) === 'env' &&
    node.arguments[0]?.text === 'PUBLIC_BLOG_TITLE'
  )
    node = node.arguments[1];
  if (
    field.id === 'themeConfig.defaultTheme' &&
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken &&
    node.left.getText(src).includes('PUBLIC_BLOG_THEME')
  )
    node = node.right;
  if (!node) return;
  let value;
  if (field.type === 'switch') {
    if (![ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(node.kind)) return;
    value = node.kind === ts.SyntaxKind.TrueKeyword;
  } else if (['number', 'size', 'hue'].includes(field.type)) {
    if (ts.isNumericLiteral(node)) value = Number(node.text);
    else if (
      ts.isPrefixUnaryExpression(node) &&
      node.operator === ts.SyntaxKind.MinusToken &&
      ts.isNumericLiteral(node.operand)
    )
      value = -Number(node.operand.text);
    else return;
  } else if (['posts', 'list', 'menu', 'social', 'journey'].includes(field.type)) {
    if (!ts.isArrayLiteralExpression(node)) return;
    // Never discard comments embedded in a hand-edited list.
    const scanner = ts.createScanner(
      ts.ScriptTarget.Latest,
      false,
      ts.LanguageVariant.Standard,
      node.getText(src),
    );
    for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
      if (token === ts.SyntaxKind.SingleLineCommentTrivia || token === ts.SyntaxKind.MultiLineCommentTrivia)
        return;
    }
    if (['menu', 'social', 'journey'].includes(field.type)) {
      value = readLinks(node, field.type);
      if (!value) return;
    } else {
      if (!node.elements.every(ts.isStringLiteralLike)) return;
      value = node.elements.map((n) => n.text);
    }
  } else if (
    field.id === 'aboutConfig.story' && ts.isTaggedTemplateExpression(node) &&
    node.tag.getText(src) === 'String.raw' && ts.isNoSubstitutionTemplateLiteral(node.template)
  ) {
    // A raw Markdown template without interpolations is safe to edit as plain text.
    value = node.template.rawText ?? node.template.text;
  } else {
    if (!ts.isStringLiteralLike(node)) return;
    value = node.text;
  }
  return { start: node.getStart(src), end: node.end, value };
}

const byFile = Map.groupBy(fields, (field) => field.file);
function load(root) {
  const files = new Map();
  const nodes = new Map();
  let icons = [];
  const hash = createHash('sha256');
  for (const [file, section] of byFile) {
    const target = path.join(root, file);
    if (!fs.lstatSync(target).isFile() || fs.realpathSync(target) !== target)
      throw Error('请使用普通配置文件 ' + file);
    const text = fs.readFileSync(target, 'utf8');
    files.set(file, text);
    hash.update(file).update('\0').update(text).update('\0');
    const src = parse(file, text);
    if (file === 'src/config.ts') {
      const keys = src.statements.find((n) => ts.isTypeAliasDeclaration(n) && n.name.text === 'IconKey')?.type;
      if (keys && ts.isUnionTypeNode(keys))
        icons = keys.types.flatMap((n) =>
          ts.isLiteralTypeNode(n) && ts.isStringLiteral(n.literal) ? [n.literal.text] : [],
        );
    }
    for (const field of section) nodes.set(field.id, locate(src, field));
  }
  return { files, nodes, icons, revision: hash.digest('hex') };
}

function validate(field, value, root, posts, icons) {
  const reject = (reason) => {
    throw new Error(reason);
  };
  if (field.type === 'switch') {
    if (typeof value !== 'boolean') reject('需要开关值。');
  } else if (['menu', 'social', 'journey'].includes(field.type)) {
    checkLinks(value, field.type, icons, reject);
  } else if (field.type === 'size') {
    if (!Number.isFinite(value) || value < field.min || value > field.max)
      reject('请填写 0.875 到 1.5 之间的数字。');
  } else if (['number', 'hue'].includes(field.type)) {
    if (!Number.isSafeInteger(value) || value < field.min || value > (field.max ?? Number.MAX_SAFE_INTEGER))
      reject(field.max ? `请填 ${field.min} 到 ${field.max} 之间的整数。` : `请填不小于 ${field.min} 的整数。`);
  } else if (['list', 'posts'].includes(field.type)) {
    if (!Array.isArray(value) || !value.every((v) => typeof v === 'string' && v.trim()))
      reject('请填写非空文本列表。');
    if (new Set(value).size !== value.length) reject('有重复项，请移除。');
    if (field.type === 'posts' && value.some((id) => !posts.some((p) => p.id === id)))
      reject('包含不可用的文章，请重新选择。');
  } else {
    if (typeof value !== 'string') reject('需要文本。');
    if (field.id === 'siteConfig.publicUrl' && value) resolveSite(value, { required: true });
    if (field.id === 'commentDefaults.envId' && value) {
      const problems = commentProblems({ provider: 'twikoo', twikoo: { envId: value.trim() } });
      if (problems.length) reject(problems[0]);
    }
    if (field.type === 'url' && (value || field.id !== 'announcementConfig.link') && !validLink(value))
      reject('请输入站内路径或完整的 HTTP(S) 网址。');
    if (field.type === 'choice' && !Object.hasOwn(field.choices, value)) reject('请选择列表内的选项。');
    if ((field.type === 'required' || field.key === 'favicon') && !value.trim()) reject('不能为空。');
    if (
      field.type === 'date' &&
      (!/^\d{4}-\d\d-\d\d$/.test(value) ||
        !Number.isFinite(Date.parse(value)) ||
        new Date(value).toISOString().slice(0, 10) !== value)
    )
      reject('需要有效日期，例如 2025-04-01。');
    if (field.type === 'image' && value) {
      if (/^https?:/i.test(value) && validLink(value)) return;
      if (!/^\/(?!\/)/.test(value) || value.includes('\\')) reject('请使用 / 开头的路径或完整的 HTTP(S) 网址。');
      let name;
      try {
        name = decodeURIComponent(value.split(/[?#]/)[0]);
      } catch {
        reject('路径编码有误。');
      }
      if (
        name.includes('\0') ||
        name.includes('\\') ||
        name.split('/').includes('..') ||
        !fs.statSync(path.join(root, 'public', name), { throwIfNoEntry: false })?.isFile()
      )
        reject('在 public 下找不到该文件，请先放入图片。');
    }
  }
}

// Both the CLI and the panel inspect literal values without running the author's code.
function inspect(entries, root, posts, icons) {
  const issues = [];
  for (const [field, value] of entries) {
    if (value === undefined) continue;
    try {
      validate(field, value, root, posts, icons);
    } catch (error) {
      const { id, label, file } = field;
      issues.push({ id, label, file, reason: error.message });
    }
  }
  return issues;
}

// Advisory only. A user may add a custom route or deploy a redirect later.
function linkWarnings(values, root) {
  const warnings = [];
  const pages = new Set(values.filter(f => f.card === '页面开关').map(f => f.block.replace(/Config$/, '')));
  const known = new Set(['rss.xml', 'robots.txt', 'sitemap-index.xml', 'search.json', '404.html', 'page']);
  for (const f of values) {
    if (!f.value || !['menu', 'social', 'journey', 'url'].includes(f.type)) continue;
    const urls = f.type === 'url' ? [f.value] : f.value.filter(item => item.enable !== false)
      .flatMap(item => [item.href, ...(item.children ?? []).map(child => child.href)]);
    for (const url of new Set(urls)) {
      if (typeof url !== 'string' || !/^\/(?!\/)/.test(url)) continue;
      const route = url.split(/[?#]/)[0].replace(/^\/|\/$/g, '');
      const first = route.split('/')[0];
      if (!first || pages.has(first) || known.has(first)) continue;
      if (!/^[\p{L}\p{N}_-]+$/u.test(first)) continue;
      if (['public', 'src/pages'].some(folder => ['', '.astro', '.md', '.mdx', '.ts'].some(ext =>
        fs.existsSync(path.join(root, folder, first + ext))))) continue;
      const { id, label, file } = f;
      warnings.push({ id, label, file, reason: '未找到站内入口 ' + url + '，请核对路径或重定向。' });
    }
  }
  return warnings;
}

export function editor(directory = process.cwd(), titleOverride) {
  const root = fs.realpathSync(directory);
  let undo;
  function publicPosts() {
    return [...scanPosts(path.join(root, 'src/content/posts'))]
      .filter((p) => p.id && p.data?.title && !p.data.hidden && !p.data.draft && !p.data.external)
      .map((p) => ({ id: p.id, title: String(p.data.title) }));
  }

  function snapshot({ nodes, revision, icons }) {
    const posts = publicPosts();
    const values = fields.map((f) => ({ ...f, value: nodes.get(f.id)?.value }));
    const issues = inspect(
      values.map((f) => [f, f.value]),
      root,
      posts,
      icons,
    );
    issues.push(...linkWarnings(values, root));
    const modes = [['开发', readEnvironment('development', root)], ['生产', readEnvironment('production', root)]];
    const overrides = {};
    for (const [id, key] of Object.entries({
      'siteConfig.title': 'PUBLIC_BLOG_TITLE',
      'siteConfig.publicUrl': 'SITE_URL',
      'themeConfig.defaultTheme': 'PUBLIC_BLOG_THEME',
      'commentDefaults.provider': 'PUBLIC_COMMENT_PROVIDER',
      'commentDefaults.envId': 'PUBLIC_TWIKOO_ENV_ID',
      'commentDefaults.region': 'PUBLIC_TWIKOO_REGION',
    })) {
      const active = modes.filter(([, env]) => {
        const value = env[key]?.trim();
        return key === 'PUBLIC_BLOG_THEME' ? ['light', 'dark', 'system'].includes(value) : !!value;
      });
      if (active.length) overrides[id] = { key, modes: active.map(([mode]) => mode) };
    }
    const comments = commentSettings((key, fallback) => modes[1][1][key]?.trim() || fallback, {
      provider: nodes.get('commentDefaults.provider')?.value || 'none',
      envId: nodes.get('commentDefaults.envId')?.value || '',
      region: nodes.get('commentDefaults.region')?.value || '',
    });
    if (nodes.get('guestbookConfig.enable')?.value && (comments.provider === 'none' || commentProblems(comments).length))
      issues.push({ ...byId.get('guestbookConfig.enable'), reason: '发布时未接入 Twikoo，读者无法写留言。' });
    return {
      revision,
      overrides,
      titleOverride: titleOverride ?? !!overrides['siteConfig.title'],
      icons,
      issues,
      themeOverride: !!overrides['themeConfig.defaultTheme'],
      canUndo: undo?.revision === revision,
      posts,
      fields: values,
    };
  }
  return {
    read: () => snapshot(load(root)),
    update({ revision, changes, restore }) {
      const state = load(root);
      if (revision !== state.revision) throw Error('磁盘上的配置已变化。请先记下未保存的改动，再刷新页面。');
      if (restore) {
        if (undo?.revision !== revision) throw Error('没有可撤销的保存。');
        replaceConfig(root, state.files, undo.files);
        undo = undefined;
      } else {
        const edits = new Map();
        const pending = [];
        for (const [id, value] of Object.entries(changes ?? {})) {
          const f = byId.get(id);
          const node = state.nodes.get(id);
          if (!f || !node) throw Error('该项目不支持自动修改。');
          if (JSON.stringify(node.value) === JSON.stringify(value)) continue;
          pending.push([f, value]);
        }
        const issues = inspect(pending, root, publicPosts(), state.icons);
        if (issues.length) {
          const message = issues.map((i) => i.label + '（' + i.id + '）' + i.reason).join('\n');
          throw Object.assign(new Error(message), { issues });
        }
        for (const [f, value] of pending) {
          const node = state.nodes.get(f.id);
          if (!edits.has(f.file)) edits.set(f.file, []);
          const code = ['menu', 'social', 'journey'].includes(f.type)
            ? JSON.stringify(value, null, 2)
                .replace(/^( +)"([a-z]+)":/gm, '$1$2:')
                .replaceAll('\n', state.files.get(f.file).includes('\r\n') ? '\r\n  ' : '\n  ')
            : JSON.stringify(value);
          edits.get(f.file).push({ ...node, code });
        }
        if (!edits.size) throw Error('没有需要保存的变化。');
        const next = new Map();
        for (const [file, list] of edits) {
          let text = state.files.get(file);
          for (const e of list.sort((a, b) => b.start - a.start))
            text = text.slice(0, e.start) + e.code + text.slice(e.end);
          next.set(file, text);
        }
        replaceConfig(root, state.files, next);
        undo = {
          revision: load(root).revision,
          files: new Map([...next.keys()].map((f) => [f, state.files.get(f)])),
        };
      }
      return snapshot(load(root));
    },
  };
}

// 初始化向导：node scripts/setup.mjs
// 也可以传参跳过提问：node scripts/setup.mjs --title 我的博客 --name 张三 --hue 188
import fs from 'node:fs';
import readline from 'node:readline/promises';
import { parseArgs } from 'node:util';
import ts from 'typescript';
import { byId } from './settings/fields.mjs';
import { parse, configValue, replaceConfig } from './config-source.mjs';

const FILE = 'src/config.ts';
let rl;
try {
  const { values } = parseArgs({
    options: {
      title: { type: 'string' },
      subtitle: { type: 'string' },
      description: { type: 'string' },
      name: { type: 'string' },
      bio: { type: 'string' },
      hue: { type: 'string' },
      'clear-social': { type: 'boolean' },
      yes: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(
      '用法：node scripts/setup.mjs [--title 站点名 --subtitle 副标题 --description 简介 --name 作者 --bio 介绍 --hue 0到360 --clear-social --yes]',
    );
    process.exit(0);
  }
  if (!fs.lstatSync(FILE).isFile()) throw new Error(`请使用普通配置文件 ${FILE}`);
  const src = fs.readFileSync(FILE, 'utf8');
  const source = parse(FILE, src);
  const edits = [];

  function field(block, key) {
    const value = configValue(source, block, key);
    if (!value) throw new Error(`无法直接编辑 ${block}.${key}，请检查 ${FILE}`);
    if (
      ts.isCallExpression(value) &&
      ts.isIdentifier(value.expression) &&
      value.expression.text === 'env' &&
      value.arguments[0]?.text === 'PUBLIC_BLOG_TITLE' &&
      block === 'siteConfig' &&
      key === 'title'
    ) {
      const fallback = value.arguments[1];
      if (fallback && ts.isStringLiteralLike(fallback)) return fallback;
    }
    if (ts.isStringLiteralLike(value) || ts.isNumericLiteral(value)) return value;
    throw new Error(`${block}.${key} 使用了自定义表达式，请在 ${FILE} 中手动修改这一项`);
  }

  if (process.stdin.isTTY && process.argv.length === 2) {
    rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  }
  const ask = async (question, fallback, key) => {
    if (values[key] !== undefined) return values[key];
    if (!rl) return fallback;
    return (await rl.question(`${question}（${fallback}）：`)).trim() || fallback;
  };

  console.log('\n博客初始化\n');
  for (const id of ['siteConfig.title', 'siteConfig.subtitle', 'siteConfig.description', 'authorConfig.name', 'authorConfig.bio']) {
    const { block, key, label, type } = byId.get(id);
    const option = key;
    if (!rl && values[option] === undefined) continue;
    const node = field(block, key);
    const value = await ask(label, node.text, option);
    if (type === 'required' && !value.trim()) throw new Error('站点名称和作者名字不能为空');
    const quoted = JSON.stringify(value)
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
    edits.push({ start: node.getStart(source), end: node.end, value: quoted });
  }
  if (rl || values.hue !== undefined) {
    const node = field('themeConfig', 'accentHue');
    const hue = await ask(
      '主色色相 0-360（32 橙红 / 188 青 / 225 蓝 / 146 绿 / 352 玫红）',
      node.text,
      'hue',
    );
    if (!hue.trim() || !Number.isFinite(Number(hue)) || Number(hue) < 0 || Number(hue) > 360) {
      throw new Error('--hue 必须是 0 到 360 之间的数字');
    }
    edits.push({ start: node.getStart(source), end: node.end, value: String(Math.round(Number(hue)) % 360) });
  }

  const social = configValue(source, 'authorConfig', 'social');
  if (values['clear-social']) {
    if (!social || !ts.isArrayLiteralExpression(social)) {
      throw new Error('社交链接使用了自定义表达式，请在配置面板或源码中手动调整。');
    }
    edits.push({ start: social.getStart(source), end: social.end, value: '[]' });
  } else if (social && (!ts.isArrayLiteralExpression(social) || social.elements.length)) {
    console.log('已保留原站社交链接。发布前请运行 npm run config 核对账号和邮箱，并检查文章、关于页、工具、友链与图库。');
  }

  let updated = src;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    updated = updated.slice(0, edit.start) + edit.value + updated.slice(edit.end);
  }
  if (updated !== src) {
    replaceConfig(process.cwd(), new Map([[FILE, src]]), new Map([[FILE, updated]]));
  }
  console.log(
    `\n${updated !== src ? `已更新 ${FILE}` : '当前配置已保留'}。站点地址请通过环境变量 SITE_URL 设置（见 .env.example）。`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  rl?.close();
}

import { loadEnv } from 'vite';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { configValue, parse } from './config-source.mjs';
import { searchSettings } from '../src/lib/search-settings.mjs';

const local = new URL('http://localhost:4321/');

export function readEnvironment(mode, root = process.cwd()) {
  return { ...loadEnv(mode, root, ''), ...process.env };
}

// Mirror the editable literal defaults without evaluating user code in Node.
export function readBuildEnv(mode = 'production', root = process.cwd()) {
  const env = readEnvironment(mode, root);
  const file = join(root, 'src/config.ts');
  const src = parse(file, readFileSync(file, 'utf8'));
  const literal = (block, key) => {
    const node = configValue(src, block, key);
    if (node && ts.isStringLiteralLike(node)) return node.text;
    if (node && ts.isCallExpression(node) && node.expression.getText(src) === 'env') {
      const [name, fallback] = node.arguments;
      if (name && ts.isStringLiteralLike(name))
        return env[name.text]?.trim() || (fallback && ts.isStringLiteralLike(fallback) ? fallback.text : '');
    }
  };
  const fallback = (name, block, key) => {
    if (!env[name]?.trim()) env[name] = literal(block, key) ?? '';
  };
  fallback('SITE_URL', 'siteConfig', 'publicUrl');
  fallback('PUBLIC_COMMENT_PROVIDER', 'commentDefaults', 'provider');
  fallback('PUBLIC_TWIKOO_ENV_ID', 'commentDefaults', 'envId');
  fallback('PUBLIC_TWIKOO_REGION', 'commentDefaults', 'region');
  const enabled = configValue(src, 'searchConfig', 'enable');
  const provider = literal('searchConfig', 'provider');
  const algolia = {
    appId: literal('searchConfig', 'algolia.appId'),
    indexName: literal('searchConfig', 'algolia.indexName'),
    searchKey: literal('searchConfig', 'algolia.searchKey'),
  };
  // Leave custom expressions to the final check on the actual Astro configuration.
  if (enabled?.kind === ts.SyntaxKind.TrueKeyword && provider !== undefined &&
      (provider !== 'algolia' || Object.values(algolia).every(value => value !== undefined))) {
    env.searchSettings = searchSettings({ enable: true, provider, algolia });
  }
  return env;
}

/** SITE_URL is the public URL of the blog, including its mount path, if any. */
export function resolveSite(value, { required = false } = {}) {
  const raw = value?.trim();
  if (!raw) {
    if (required) throw new Error('缺少发布地址。请在面板填写发布地址或设置 SITE_URL（含部署子路径），或运行 npm run build -- --local 本地预览。');
    return { origin: local.origin, base: '/', url: local.href, configured: false };
  }
  let target;
  try {
    target = new URL(raw);
  } catch {
    throw new Error('SITE_URL 必须是完整的 http(s) URL。');
  }
  const h = target.hostname.toLowerCase().replace(/\.$/, '');
  if (!/^https?:\/\/[^/]/i.test(raw) || !['https:', 'http:'].includes(target.protocol) || target.username || target.password || /[?#\\\s]/.test(raw)) {
    throw new Error('SITE_URL 必须是完整的 http(s) URL，不能含凭据、查询参数或片段。');
  }
  if (!h.includes('.') || h.endsWith('.localhost') || h.endsWith('.local') || /^\d+(?:\.\d+){3}$/.test(h) || ['example.com', 'example.org', 'example.net', 'test', 'invalid', 'example'].some((d) => h === d || h.endsWith(`.${d}`))) {
    throw new Error('SITE_URL 必须使用公开域名，不能使用本机、IP 或示例域名。');
  }
  const path = target.pathname.replace(/\/+$/, '');
  if (!/^(?:\/[A-Za-z0-9._~-]+)*$/.test(path)) throw new Error('SITE_URL 的部署子路径只能包含数字、英文字母和 . _ ~ -。');
  return { origin: target.origin, base: path || '/', url: `${target.origin}${path}/`, configured: true };
}

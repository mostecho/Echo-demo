import { loadEnv } from 'vite';

const local = new URL('http://localhost:4321/');

export function readBuildEnv(mode = 'production') {
  return { ...loadEnv(mode, process.cwd(), ''), ...process.env };
}

/** SITE_URL is the public URL of the blog, including its mount path, if any. */
export function resolveSite(value, { required = false } = {}) {
  const raw = value?.trim();
  if (!raw) {
    if (required) throw new Error('缺少 SITE_URL。请设置正式公开网址（含部署子路径），或运行 npm run build -- --local 本地预览。');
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

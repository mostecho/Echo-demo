import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { readBuildEnv, resolveSite } from './site-settings.mjs';

const local = process.argv.includes('--local');
const site = resolveSite(readBuildEnv().SITE_URL, { required: !local });
const base = site.base === '/' ? '' : site.base;
const outIndex = process.argv.indexOf('--out-dir');
const dist = outIndex < 0 ? 'dist' : process.argv[outIndex + 1];
if (!dist || dist.startsWith('--')) throw new Error('--out-dir 需要指定输出目录。');
const read = (path) => readFileSync(join(dist, path), 'utf8');
function* files(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (/^index (?:[2-9]|[1-9]\d+)\.html$/i.test(entry.name) && existsSync(join(directory, 'index.html'))) {
      throw new Error(`发现疑似同步产生的旧页面 ${path}，请移走旧构建目录后重新构建。`);
    }
    if (entry.isDirectory()) yield* files(path);
    else if (entry.name.endsWith('.html')) yield path;
  }
}
let count = 0;
const isFile = (path) => existsSync(path) && statSync(path).isFile();
const checked = new Map();
const anchors = new Map();
const fragments = [];
const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };
const decode = text => text.replace(/&(amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi, (raw, key) => {
  if (!key.startsWith('#')) return entities[key] ?? raw;
  const n = Number(key.slice(1).replace(/^x/i, '0x'));
  return n <= 0x10ffff ? String.fromCodePoint(n) : raw;
});

function checkTarget(href, source, from = site.url) {
  const url = new URL(href, from);
  assert.ok(url.origin === site.origin && (url.pathname === base || url.pathname.startsWith(base + '/')), source + ': path escapes mount: ' + href);
  let file = checked.get(url.pathname);
  if (!file) {
    const parts = url.pathname.slice(base.length).split('/').map(decodeURIComponent);
    assert.ok(parts.every(part => !/[\\/]/.test(part) && part !== '..'), source + ': invalid path: ' + href);
    const target = join(dist, ...parts);
    file = isFile(target) ? target : join(target, 'index.html');
    assert.ok(isFile(file), source + ': missing target: ' + href);
    checked.set(url.pathname, file);
  }
  const fragment = url.hash.slice(1).split(':~:')[0];
  if (fragment && file.endsWith('.html')) fragments.push({ file, fragment: decodeURIComponent(fragment), source, href });
}
for (const path of files(dist)) {
  const html = readFileSync(path, 'utf8');
  const route = relative(dist, path).split(sep).map(encodeURIComponent).join('/').replace(/(^|\/)index\.html$/, '$1');
  const from = new URL(route, site.url);
  const ids = new Set();
  anchors.set(path, ids);
  // Skip non-markup content, but keep opening script tags for src validation.
  const markup = html.replace(/<!--[\s\S]*?-->|(<(script|style)\b[^>]*>)[\s\S]*?<\/\2\s*>/gi, '$1');
  for (const [, tag, attrs] of markup.matchAll(/<([a-z][\w:.-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi)) {
    for (const [, key, a, b, c] of attrs.matchAll(/\s+([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      const attr = key.toLowerCase();
      if (!['id', 'name', 'href', 'src', 'poster'].includes(attr)) continue;
      const value = decode(a ?? b ?? c);
      if (attr === 'id' || attr === 'name') {
        if (attr === 'id' || tag === 'a') ids.add(value);
        continue;
      }
      const href = value.trim();
      if (!href || /^(?:[a-z][\w+.-]*:|\/\/)/i.test(href)) continue;
      if (href.startsWith('#') && tag !== 'a' && tag !== 'area') continue;
      checkTarget(href, path, from);
    }
  }
  if (local) assert.match(html, /name="robots" content="noindex/, path);
  count++;
}
const index = read('index.html');
assert.ok(index.includes(`rel="canonical" href="${site.url}"`), 'home canonical URL');
for (const [, link] of read('rss.xml').matchAll(/<link>([^<]+)<\/link>/g)) checkTarget(decode(link), 'rss.xml');
assert.ok(read('rss.xml').includes(`<link>${site.url}</link>`), 'RSS public URL');
assert.ok(!existsSync(join(dist, 'search-settings.json')), 'temporary search settings are present');
if (existsSync(join(dist, 'search.json'))) {
  for (const item of JSON.parse(read('search.json'))) {
    checkTarget(item.url, 'search.json');
    assert.ok(item.url.startsWith(`${base}/`), `search path: ${item.url}`);
  }
}
if (readBuildEnv().PUBLIC_SEARCH_PROVIDER?.trim() === 'pagefind' && !existsSync(join(dist, 'search.json'))) {
  assert.ok(isFile(join(dist, 'pagefind', 'pagefind.js')), 'Pagefind bundle is missing');
}
const sitemapDeclared = index.includes('rel="sitemap"');
assert.equal(existsSync(join(dist, 'sitemap-index.xml')), sitemapDeclared, '站点地图文件与首页声明不一致');
if (local) {
  assert.match(read('robots.txt'), /^User-agent: \*\s+Disallow: \/\s*$/);
  assert.ok(!existsSync(join(dist, 'sitemap-index.xml')), 'preview must not generate a sitemap');
} else if (existsSync(join(dist, 'sitemap-index.xml'))) {
  for (const [, href] of read('sitemap-index.xml').matchAll(/<loc>([^<]+)<\/loc>/g)) {
    assert.ok(href.startsWith(site.url), `sitemap index location: ${href}`);
    const sitemap = read(href.slice(site.url.length));
    for (const [, url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      checkTarget(url, href);
      assert.ok(url === site.url.slice(0, -1) || url.startsWith(site.url), `sitemap page URL: ${url}`);
    }
  }
}
// Check after visiting every page so forward and cross-page anchors work.
for (const { file, fragment, source, href } of fragments) {
  if (fragment.toLowerCase() === 'top') continue;
  assert.ok(anchors.get(file)?.has(fragment), source + ': missing anchor: ' + href);
}
console.log(`Checked ${count} HTML documents, RSS and search at ${site.url}${local ? ' (local preview)' : ''}.`);

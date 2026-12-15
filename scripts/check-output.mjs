import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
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
    if (entry.isDirectory()) yield* files(path);
    else if (entry.name.endsWith('.html')) yield path;
  }
}
let count = 0;
const isFile = (path) => existsSync(path) && statSync(path).isFile();
for (const path of files(dist)) {
  const html = readFileSync(path, 'utf8');
  for (const [, href] of html.matchAll(/\s(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
    const url = new URL(href.replaceAll('&amp;', '&'), site.origin);
    assert.ok(url.pathname === `${base}/` || url.pathname.startsWith(`${base}/`), `${path}: path escapes mount: ${href}`);
    const target = join(dist, url.pathname.slice(base.length).split('/').map(decodeURIComponent).join('/'));
    assert.ok(isFile(target) || isFile(join(target, 'index.html')), `${path}: missing target: ${href}`);
  }
  if (local) assert.match(html, /name="robots" content="noindex/, path);
  count++;
}
const index = read('index.html');
assert.ok(index.includes(`rel="canonical" href="${site.url}"`), 'home canonical URL');
assert.ok(read('rss.xml').includes(`<link>${site.url}</link>`), 'RSS public URL');
assert.ok(!existsSync(join(dist, 'search-settings.json')), 'temporary search settings are present');
if (existsSync(join(dist, 'search.json'))) {
  for (const item of JSON.parse(read('search.json'))) {
    assert.ok(item.url.startsWith(`${base}/`), `search path: ${item.url}`);
  }
}
if (readBuildEnv().PUBLIC_SEARCH_PROVIDER?.trim() === 'pagefind' && !existsSync(join(dist, 'search.json'))) {
  assert.ok(isFile(join(dist, 'pagefind', 'pagefind.js')), 'Pagefind bundle is missing');
}
if (local) {
  assert.match(read('robots.txt'), /^User-agent: \*\s+Disallow: \/\s*$/);
  assert.ok(!existsSync(join(dist, 'sitemap-index.xml')), 'preview must not generate a sitemap');
} else if (existsSync(join(dist, 'sitemap-index.xml'))) {
  for (const [, href] of read('sitemap-index.xml').matchAll(/<loc>([^<]+)<\/loc>/g)) {
    assert.ok(href.startsWith(site.url), `sitemap index location: ${href}`);
    const sitemap = read(href.slice(site.url.length));
    for (const [, url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      assert.ok(url === site.url.slice(0, -1) || url.startsWith(site.url), `sitemap page URL: ${url}`);
    }
  }
}
console.log(`Checked ${count} HTML documents, RSS and search at ${site.url}${local ? ' (local preview)' : ''}.`);

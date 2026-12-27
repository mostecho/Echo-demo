// Maintainer-only check. Run against a local preview of the same dist/ tree.
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const [preview = 'http://127.0.0.1:4321/', name = 'current', baseline] = process.argv.slice(2);
const base = new URL(preview);
if (!['localhost', '127.0.0.1', '[::1]'].includes(base.hostname) || !base.pathname.endsWith('/'))
  throw new Error('请使用带末尾斜杠的本机预览地址，子路径也要写全。');
const dir = (id) => {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error('截图目录名只能用字母、数字、下划线和连字符。');
  return join('output', 'visual', id);
};
if (name === baseline) throw new Error('请使用独立的对比目录。');
const output = dir(name);
await mkdir(output, { recursive: true });
const files = (await readdir('dist', { recursive: true }))
  .filter(file => file.endsWith('.html')).sort();
if (!files.length) throw new Error('请先构建站点。');
const failures = [];
const screens = [[320, 'light'], [390, 'dark'], [820, 'light'], [1360, 'light'], [1360, 'dark']];
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });

async function compare(path, file) {
  const read = (f) => sharp(f).removeAlpha().raw().toBuffer();
  const [current, previous] = await Promise.all([read(path), read(join(dir(baseline), file))]);
  if (current.length !== previous.length) return 1;
  let changed = 0;
  for (let n = 0; n < current.length; n += 3) {
    if (Math.abs(current[n] - previous[n]) > 24 || Math.abs(current[n+1] - previous[n+1]) > 24 ||
        Math.abs(current[n+2] - previous[n+2]) > 24) changed++;
  }
  return 3 * changed / current.length;
}

async function check([width, colorScheme]) {
  const page = await browser.newPage({
    viewport: { width, height: 844 }, colorScheme, reducedMotion: 'reduce',
    hasTouch: width <= 820, locale: 'zh-CN',
  });
  await page.addInitScript(theme => {
    if (window === window.top) localStorage.setItem('theme', theme);
  }, colorScheme);
  await page.route('**/*', route => new URL(route.request().url()).origin === base.origin
    ? route.continue() : route.abort());
  let key;
  const fail = (message) => failures.push({ key, message });
  page.on('pageerror', e => fail(e.message));
  page.on('response', r => {
    if (r.status() >= 400 && new URL(r.url()).origin === base.origin) fail(r.status() + ' ' + r.url());
  });
  for (const file of files) {
    const route = file.split(sep).join('/').replace(/index\.html$/, '');
    key = [width, colorScheme, route.replace(/\//g, '_') || 'home'].join('-');
    try {
      await page.goto(new URL(route, base).href);
      // A client-only island can still be mounting after load. Wait for its real content.
      await page.locator('astro-island[client="only"][ssr], .wall-preview').first()
        .waitFor({ state: 'detached', timeout: 8000 });
      const issues = await page.evaluate(async () => {
        const images = [...document.images].filter(img => img.src.startsWith(location.origin + '/'));
        for (const img of images) img.loading = 'eager';
        await Promise.allSettled(images.map(img => img.decode()));
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const issues = images.filter(img => !img.naturalWidth).map(img => 'broken ' + img.src);
        if (!document.title.trim()) issues.push('missing title');
        if (document.documentElement.scrollWidth > innerWidth + 1) issues.push('horizontal overflow');
        const ids = new Set();
        for (const el of document.querySelectorAll('[id]')) {
          if (el.id && ids.has(el.id)) issues.push('duplicate #' + el.id);
          ids.add(el.id);
        }
        for (const el of document.querySelectorAll('img,button,a[href],input,textarea,select,iframe')) {
          if (!el.getClientRects().length || el.closest('[inert],[aria-hidden="true"]')) continue;
          if (el instanceof HTMLImageElement) {
            if (!el.hasAttribute('alt')) issues.push('missing alt ' + el.src.slice(0, 96));
          } else if (!(el.textContent.trim() || el.title || el.getAttribute('aria-label') ||
            el.getAttribute('aria-labelledby') || el.querySelector('img[alt]:not([alt=""])') || el.labels?.length)) {
            issues.push('missing name ' + el.outerHTML.slice(0, 96));
          }
        }
        return [...new Set(issues)];
      });
      issues.forEach(fail);
      const png = key + '.png';
      const path = join(output, png);
      await page.screenshot({ path, animations: 'disabled', caret: 'hide' });
      if (baseline) {
        const ratio = await compare(path, png);
        if (ratio > 0.01) fail('changed pixels ' + (ratio * 100).toFixed(2) + '%');
      }
    } catch (error) {
      fail(error.message.slice(0, 250));
    }
  }
  await page.close();
  console.log(width, colorScheme, files.length, 'pages');
}

try {
  await Promise.all(screens.map(check));
} finally {
  await browser.close();
}
await writeFile(join(output, 'issues.json'), JSON.stringify(failures, null, 2));
console.log(failures.length, 'issues in', output);
if (failures.length) process.exitCode = 1;

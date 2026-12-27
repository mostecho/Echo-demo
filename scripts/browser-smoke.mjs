// Run against a production /notebook build with Twikoo set to https://comments.example.com/.
// Browser tooling is optional: set PLAYWRIGHT_MODULE to the installed Playwright entry point.
import assert from 'node:assert/strict';
import { createReadStream, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.PLAYWRIGHT_MODULE;
const engine = process.env.BROWSER_ENGINE || 'chromium';
assert.ok(['chromium', 'firefox', 'webkit'].includes(engine), 'Unsupported BROWSER_ENGINE');
const playwright = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const base = '/notebook';
const outDir = process.env.BLOG_SMOKE_OUT_DIR || 'dist';
const mime = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  woff2: 'font/woff2',
};
const server = createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith(`${base}/`)) throw new Error('not mounted');
    const segments = url.pathname
      .slice(base.length + 1)
      .split('/')
      .map(decodeURIComponent);
    if (segments.some((part) => part === '..' || /[/\\]/.test(part))) throw new Error('invalid path');
    let path = join(outDir, ...segments);
    if (statSync(path).isDirectory()) path = join(path, 'index.html');
    res.setHeader('Content-Type', mime[path.split('.').at(-1)] ?? 'application/octet-stream');
    createReadStream(path)
      .on('error', () => res.destroy())
      .pipe(res);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
/** @type {string[]} */
const errors = [];
try {
  browser = await playwright[engine].launch(
    process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {},
  );
  const page = await browser.newPage({
    reducedMotion: 'reduce',
    viewport: { width: 1200, height: 800 },
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /hydration|hydrated|server rendered HTML/i.test(message.text()))
      errors.push(message.text());
  });
  await page.route('https://**/*', (route) => route.abort());
  await page.route('https://owo.imaegoo.com/owo.json', (route) =>
    route.fulfill({
      json: { 表情: { type: 'emoticon', container: [{ icon: '☺', text: '笑脸' }] } },
    }),
  );
  await page.route('https://comments.example.com/**', (route) => {
    const { event, url } = route.request().postDataJSON();
    if (event === 'COMMENT_SUBMIT') {
      return route.fulfill({ json: { id: 'mock-reply' } });
    }
    const comment = {
      id: 'smoke-comment',
      nick: '访客',
      mailMd5: '',
      link: '',
      comment: '<p>这是一条已有留言</p>',
      created: Date.now(),
      updated: Date.now(),
      replies: [],
      url,
    };
    let response = { data: [comment], count: 1, more: false };
    if (event === 'GET_CONFIG') response = { config: { SHOW_EMOTION: 'true', IMAGE_CDN: 'qcloud' } };
    if (event === 'GET_COMMENTS_COUNT') response = { data: [] };
    return route.fulfill({ json: response });
  });
  const address = `http://127.0.0.1:${server.address().port}${base}`;
  await page.goto(`${address}/`, { waitUntil: 'domcontentloaded' });
  const rail = await page.locator('astro-island[data-astro-transition-persist="rail"]').elementHandle();
  assert.ok(rail);

  const fixture = process.env.BLOG_WIDGET_FIXTURE;
  if (fixture) {
    mkdirSync('output/playwright', { recursive: true });
    // Static diagrams must never bring Mermaid or its layout engine to readers.
    const libraries = {
      diagram: /\/mermaid\.[^/]+\.js$/,
      elk: /\/adapter\.[^/]+\.js$/,
      chart: /\/(?:auto|chart)[^/]*\.js$/,
      score: /\/(?:abcjs|abc_tunebook_svg|engraver-controller)[^/]*\.js$/,
    };
    for (const extension of ['md', 'mdx']) {
      const requests = [];
      const collect = (request) => requests.push(request.url());
      page.on('request', collect);
      await page.goto(`${address}/posts/${fixture}/widgets-${extension}/`, { waitUntil: 'networkidle' });
      assert.ok(await page.locator('.aw-note .katex-display .katex-html').first().isVisible());
      assert.ok(await page.locator('.aw-note p .katex .katex-html').first().isVisible());
      const tabs = page.getByRole('tablist', { name: 'Operating systems', exact: true });
      await tabs.waitFor();
      assert.ok(await page.getByText('Mac panel body.', { exact: true }).isVisible());
      assert.equal(await page.getByText('Windows panel body.', { exact: true }).isVisible(), false);
      await tabs.getByRole('tab', { name: 'macOS', exact: true }).focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(
        await tabs.getByRole('tab', { name: 'Windows', exact: true }).getAttribute('aria-selected'),
        'true',
      );
      const nested = page.getByRole('tablist', { name: 'Nested tabs', exact: true });
      await nested.getByRole('tab', { name: 'Nested B', exact: true }).click();
      assert.ok(await page.getByText('Nested second body.', { exact: true }).isVisible());
      assert.equal(await page.getByText('Nested first body.', { exact: true }).isVisible(), false);
      const requested = () =>
        Object.keys(libraries).filter((key) => requests.some((url) => libraries[key].test(url)));
      assert.deepEqual(requested(), [], 'no renderer while charts are far below the viewport');
      assert.equal(
        await page.locator('.aw-note > .aw-title').evaluate((el) => getComputedStyle(el).display),
        'flex',
      );
      assert.equal(
        await page.locator('.aw-gallery').evaluate((el) => getComputedStyle(el).display),
        'grid',
      );
      for (const selector of [
        '.aw-keyboard',
        '.aw-checkbox input[type="checkbox"]:checked:disabled',
        '.aw-radio input[type="radio"]:checked:disabled',
        '.aw-label[data-tone="tip"]',
        '.aw-note > .aw-title svg',
        '.aw-bubble[aria-describedby]',
        '.aw-chatbox .aw-chat[data-me] .aw-message',
        '.aw-cta a',
        '.aw-repo a',
        '.aw-typeit',
        '.aw-timenode',
        '.aw-gallery figcaption',
        '.aw-media video[controls][preload="none"]',
        '.aw-audio .aw-media-source[aria-label]',
        '.aw-media audio[preload="metadata"]',
      ])
        assert.ok(await page.locator(selector).isVisible(), selector);
      assert.equal(await page.locator('[data-aw-embed] iframe[loading=lazy]').count(), 1);
      assert.equal(await page.locator('[data-aw-play]').count(), 0);
      const bubble = page.locator('.aw-bubble');
      const tip = page.getByRole('tooltip', { name: 'More' });
      await bubble.hover();
      await tip.waitFor();
      await page.keyboard.press('Escape');
      await tip.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('[data-paragraph]').evaluate(el => getComputedStyle(el).textAlign), 'center');
      assert.equal(await page.locator('.aw-chat[data-me]').evaluate(el => getComputedStyle(el).alignItems), 'flex-end');
      const copyExample = page.locator('details').filter({ hasText: 'Copy this example' });
      await copyExample.locator('summary').click();
      assert.match(await copyExample.locator('pre code').textContent(), /poster="\/example\.webp"/);
      assert.equal(await copyExample.locator('video').count(), 0);
      await page.getByText('Fixture details', { exact: true }).click();
      assert.ok(await page.getByText('Fold body.', { exact: true }).isVisible());
      const spoiler = page.locator('[data-aw-spoiler]');
      const opacity = () => spoiler.locator(':scope > span').evaluate((el) => getComputedStyle(el).opacity);
      await page.mouse.move(0, 0);
      assert.equal(await opacity(), '0');
      await spoiler.hover();
      assert.equal(await opacity(), '1');
      await spoiler.click();
      await page.mouse.move(0, 0);
      assert.equal(await opacity(), '0', 'click must not pin the spoiler');
      await page.keyboard.press('Tab');
      await spoiler.focus();
      assert.equal(await opacity(), '1');
      await page.keyboard.press('Tab');
      assert.equal(await opacity(), '0');
      for (const selector of ['.aw-cta > a', '.aw-link-card:not(.aw-repo) > a']) {
        assert.equal(await page.locator(selector).getAttribute('data-astro-prefetch'), 'hover');
      }
      assert.equal(await page.locator('.aw-repo > a').getAttribute('data-astro-prefetch'), null);
      const toc = page.locator('[data-post-sidebar] > [data-post-toc]:first-child');
      assert.ok(await toc.isVisible());
      await toc.locator('summary').click();
      assert.equal(await toc.locator('nav').isVisible(), false);
      await toc.locator('summary').click();
      assert.ok(await toc.locator('nav').isVisible());
      const invalid = page
        .locator('[data-aw-render]')
        .filter({ has: page.locator('figcaption', { hasText: 'Invalid chart' }) });
      await invalid.scrollIntoViewIfNeeded();
      await invalid.getByRole('status').waitFor();
      assert.ok(await invalid.getByRole('button', { name: '重试' }).isVisible());
      await invalid.getByText('查看源码', { exact: true }).click();
      assert.ok(await invalid.locator('[data-aw-source]').isVisible());
      assert.ok(!requested().includes('elk'));
      for (const [title, selector, library] of [
        ['Fixture diagram', 'img.aw-diagram', 'diagram'],
        ['Fixture chart', 'canvas', 'chart'],
        ['Fixture score', 'svg', 'score'],
        ['Explicit ELK', 'img.aw-diagram', 'elk'],
      ]) {
        if (library === 'elk') await page.getByText('Advanced layout', { exact: true }).click();
        const widget = page
          .locator('[data-aw-render]')
          .filter({ has: page.locator('figcaption', { hasText: title }) });
        const logs = [];
        const collectLog = (message) => logs.push(message.text());
        page.on('console', collectLog);
        try {
          await widget.scrollIntoViewIfNeeded();
          await widget
            .locator(`[data-aw-output] ${selector}, [data-aw-status]:not([hidden])`)
            .first()
            .waitFor();
          assert.ok(
            await widget.locator(`[data-aw-output] ${selector}`).isVisible(),
            `${title} failed to render\n${logs.join('\n')}`,
          );
        } finally {
          page.off('console', collectLog);
        }
        assert.equal(await widget.locator('[data-aw-status]').isVisible(), false);
        assert.equal(await widget.locator('[data-aw-run]').isVisible(), false);
        assert.equal(await widget.locator('[data-aw-output] ' + selector).count(), 1);
        if (selector.startsWith('img')) assert.ok(await widget.locator(selector).evaluate(img => img.naturalWidth > 0));
      }
      if (extension === 'md')
        await page.screenshot({ path: 'output/playwright/article-widgets.png', fullPage: true });
      const fold = page.locator('details').filter({ has: page.getByText('Hidden chart', { exact: true }) });
      assert.equal(await fold.locator('canvas').count(), 0);
      await fold.locator('summary').first().click();
      await fold.locator('canvas').waitFor();
      await fold.locator('summary').first().click();
      await fold.locator('summary').first().click();
      assert.equal(await fold.locator('canvas').count(), 1);
      assert.deepEqual(requested().sort(), ['chart', 'score']);
      const bilibili = page.locator('[data-aw-embed*="bilibili"]');
      assert.match(
        await bilibili.locator('iframe').getAttribute('src'),
        /^https:\/\/player\.bilibili\.com\//,
      );
      page.off('request', collect);
    }
    await page.goto(`${address}/posts/${fixture}/encrypted/`, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-enc-form] input').fill('wrong password');
    await page.locator('[data-enc-form] button[type="submit"]').click();
    await page.locator('[data-enc-form][data-wrong]').waitFor();
    await page.locator('[data-enc-form] input').fill(process.env.BLOG_WIDGET_PASSWORD);
    await page.locator('[data-enc-form] button[type="submit"]').click();
    await page.getByRole('tablist', { name: 'Operating systems', exact: true }).waitFor();
    await page.getByRole('tab', { name: 'Windows', exact: true }).click();
    assert.ok(await page.getByText('Windows panel body.', { exact: true }).isVisible());

    await page.locator('img.aw-diagram').first().waitFor();
    const unlocked = page.locator('[data-aw-render="chart"]').first();
    await unlocked.scrollIntoViewIfNeeded();
    await unlocked.locator('canvas').waitFor();

    for (const [kind, pattern] of [
      ['chart', '**/auto.*.js'],
      ['abc', '**/abc_tunebook_svg.*.js'],
    ]) {
      const offline = await browser.newPage();
      await offline.route('https://**/*', (route) => route.abort());
      await offline.route(pattern, (route) => route.abort());
      await offline.goto(`${address}/posts/${fixture}/widgets-md/`, { waitUntil: 'networkidle' });
      const widget = offline.locator(`[data-aw-render="${kind}"]`).first();
      const run = widget.locator('[data-aw-run]');
      await widget.scrollIntoViewIfNeeded();
      await widget.getByRole('status').waitFor({ timeout: 7000 });
      await widget.getByText('查看源码', { exact: true }).click();
      assert.ok(await widget.locator('[data-aw-source]').isVisible());
      await offline.unroute(pattern);
      await offline.context().setOffline(true);
      await run.click();
      await widget.getByRole('status').waitFor();
      await offline.context().setOffline(false);
      await offline.waitForFunction(() => navigator.onLine);
      await run.click();
      await widget.locator('[data-aw-output] :is(svg,canvas)').first().waitFor({ timeout: 7000 });
      assert.equal(await widget.getByRole('status').isVisible(), false);
      assert.equal(await run.isVisible(), false);
      await offline.close();
    }

    const staticPage = await browser.newPage({ javaScriptEnabled: false });
    await staticPage.route('https://**/*', (route) => route.abort());
    await staticPage.goto(`${address}/posts/${fixture}/widgets-md/`);
    assert.equal(await staticPage.locator('[data-aw-run]:visible').count(), 0);
    assert.ok(await staticPage.locator('img.aw-diagram').first().evaluate(img => img.naturalWidth > 0));
    assert.ok(await staticPage.locator('.aw-media audio[controls]').isVisible());
    assert.equal(await staticPage.locator('.aw-toggle:visible').count(), 0);
    assert.equal(await staticPage.locator('.aw-embed iframe').count(), 1);
    assert.equal(await staticPage.locator('.aw-tab-panel:visible').count(), 4);
    await staticPage.locator('.aw-source summary').first().click();
    assert.ok(await staticPage.locator('[data-aw-source]').first().isVisible());
    await staticPage.close();
    await page.goto(address + '/moments/', { waitUntil: 'networkidle' });
    const frame = page.locator('.moment-video iframe[src*="BV14m421u7RQ"]').first();
    assert.equal(await frame.getAttribute('loading'), 'lazy');
    assert.match(await frame.getAttribute('src'), /autoplay=0/);
  }
  const mobile = await browser.newPage({
    viewport: { width: 375, height: 820 },
    isMobile: engine !== 'firefox',
    hasTouch: true,
  });
  mobile.on('pageerror', (error) => errors.push(error.message));
  await mobile.route('https://**/*', (route) => route.abort());
  for (const route of ['/', '/posts/' + fixture + '/widgets-md/']) {
    await mobile.goto(address + route, { waitUntil: 'networkidle' });
    assert.equal(
      await mobile.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      0,
      route,
    );
  }
  if (fixture) {
    await mobile.setViewportSize({ width: 320, height: 568 });
    const article = await mobile.locator('[data-article]').boundingBox();
    assert.ok(article && Math.abs(2 * article.x + article.width - 320) <= 1, 'article fits inside both mobile gutters');
    const toc = mobile.locator('[data-post-toc]');
    const first = await toc.locator('nav a').first().boundingBox();
    assert.ok(first && first.y >= 0 && first.y + first.height <= 568, 'first mobile TOC entry should fit');
    for (const selector of ['[data-post-toc] summary', '.toc a', '.aw-cta a', '.aw-tab-list button']) {
      const bounds = await mobile.locator(selector).first().boundingBox();
      assert.ok(bounds && bounds.height >= 44, selector);
    }
    const target = toc.locator('nav a').last();
    const heading = await target.getAttribute('data-id');
    await target.tap();
    await mobile.waitForFunction((id) => {
      const top = document.getElementById(id)?.getBoundingClientRect().top;
      return top >= 0 && top < innerHeight / 3 && document.querySelector('.toc [aria-current]')?.dataset.id === id;
    }, heading);
    const thumbnail = mobile.locator('.aw-gallery img[data-lightbox-trigger]').first();
    if ((await mobile.locator('html').getAttribute('data-lightbox')) === '1') {
      await thumbnail.waitFor();
      await thumbnail.tap();
      await mobile.locator('#lightbox.open').waitFor();
      await mobile.setViewportSize({ width: 844, height: 390 });
      await mobile.waitForFunction(() => {
        const rect = document.querySelector('#lightbox img').getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.top >= 0 && rect.bottom <= innerHeight + 1 &&
          Math.abs(rect.x + rect.width / 2 - innerWidth / 2) < 1 &&
          Math.abs(rect.y + rect.height / 2 - innerHeight / 2) < 1;
      });
      await mobile.locator('#lightbox .lightbox-close').tap();
      await mobile.locator('#lightbox').waitFor({ state: 'detached' });
    }
    await mobile.setViewportSize({ width: 375, height: 820 });
    await mobile.locator('.aw-bubble').tap();
    const tip = mobile.getByRole('tooltip', { name: 'More' });
    await tip.waitFor();
    const bounds = await tip.boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 375, 'mobile explanation fits viewport');
    await mobile.touchscreen.tap(4, 220);
    await tip.waitFor({ state: 'hidden' });
    const spoiler = mobile.locator('[data-aw-spoiler]');
    await spoiler.tap();
    await mobile.waitForFunction(() => getComputedStyle(document.querySelector('[data-aw-spoiler] > span')).opacity === '0');
    await mobile.evaluate(() => {
      document.documentElement.dataset.theme = 'dark';
    });
    for (const kind of ['mermaid', 'chart', 'abc']) {
      const widget = mobile.locator(`[data-aw-render="${kind}"]`).first();
      await widget.scrollIntoViewIfNeeded();
      await widget.locator('[data-aw-output] :is(img,svg,canvas)').first().waitFor();
      assert.equal(
        await mobile.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        0,
        kind,
      );
      await widget.screenshot({ path: `output/playwright/article-${kind}-mobile.png` });
    }
  }
  await mobile.close();
  assert.deepEqual(errors, []);
  await page.unrouteAll({ behavior: 'wait' });
  console.log(
    `Browser smoke checks passed (${process.platform}, ${engine} ${browser.version()}, mocked Twikoo).`,
  );
} finally {
  await browser?.close();
  server.close();
}

// Integration test: exercises real content loading, routing, SSR metadata and public feeds.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

const id = `regression-${randomUUID()}`;
const dir = join('src', 'content', 'posts', id);
// Astro stages external outDirs in .astro, which can carry unrelated files into the output.
const dist = mkdtempSync(join(process.cwd(), 'node_modules', '.monstecho-verify-'));
const password = `${id}-password`;
const body = `${id}-private-body`;
const summary = `${id}-private-summary`;
const hidden = `${id}-hidden`;
const draft = `${id}-draft`;
const origin = 'https://theme-check.github.io';
const base = '/notebook';
const browserChecks = Boolean(process.env.PLAYWRIGHT_MODULE);
const env = {
  ...process.env, PUBLIC_SEARCH_PROVIDER: 'local', SITE_URL: `${origin}${base}/`,
  PUBLIC_COMMENT_PROVIDER: browserChecks ? 'twikoo' : 'none',
  PUBLIC_TWIKOO_ENV_ID: 'https://comments.example.com/',
};
const widgets = `
:::note[Widget fixture]{type=tip}

**Markdown inside a note.**

:::

::::::tabs[Operating systems]

:::::tab[macOS]

Mac panel body.

:::::

:::::tab[Windows]

Windows panel body.

::::tabs[Nested tabs]

:::tab[Nested A]

Nested first body.

:::

:::tab[Nested B]

Nested second body.

:::

::::

:::::

::::::

:::fold[Fixture details]

Fold body.

:::

:spoiler[Hidden ending]

::github[Astro repository]{repo="withastro/astro"}

::link[About]{href="/about/"}

::youtube[Video fixture]{id="dQw4w9WgXcQ"}

\`\`\`mermaid Fixture diagram
flowchart LR
 A[Write] --> B[Publish]
\`\`\`

\`\`\`chart Fixture chart
{"type":"bar","data":{"labels":["A","B"],"datasets":[{"label":"Count","data":[1,2]}]}}
\`\`\`

\`\`\`abc Fixture score
X:1
T:Scale
M:4/4
L:1/4
K:C
C D E F|G A B c|
\`\`\`

\`\`\`chart Invalid chart
{}
\`\`\`
`;

const run = (script, buildEnv = env) => {
  const result = spawnSync(process.execPath, [script, '--out-dir', dist], { env: buildEnv, encoding: 'utf8' });
  assert.equal(result.status, 0, result.error?.message ?? `${result.stdout}\n${result.stderr}`);
};

mkdirSync(dir);
try {
  writeFileSync(join(dir, 'encrypted.md'), `---\ntitle: Encrypted fixture\ndate: 2026-01-01\nlang: en-US\npinned: true\nsticky: 1000000\nencrypted: true\npassword: ${password}\ndescription: ${summary}\n---\n\n## ${body}\n\nAn inline formula $x=1$.\n`);
  writeFileSync(join(dir, 'hidden.md'), `---\ntitle: Hidden fixture\ndate: 2026-01-01\nslug: ${hidden}/nested\nabbrlink: 42\nhidden: true # comment\n---\n\nHidden fixture body\n`);
  writeFileSync(join(dir, 'draft.md'), `---\ntitle: Draft fixture\ndate: 2026-01-01\nslug: ${draft}\ndraft: true\n---\n\nDraft fixture body\n`);
  for (const extension of ['md', 'mdx']) {
    writeFileSync(join(dir, `widgets.${extension}`), `---\ntitle: Widgets ${extension}\nslug: ${id}/widgets-${extension}\ndate: 2026-01-01\nhome: false\nsidebarPosts: ${extension === 'md' ? `["${id}/widgets-mdx", "${hidden}/nested", "${draft}", "missing-post", "${id}/widgets-md", "${id}/widgets-mdx"]` : '[]'}\n---\n${widgets}`);
  }
  // Keep interactive content inside the encrypted payload through the normal article route.
  const encryptedFile = join(dir, 'encrypted.md');
  writeFileSync(encryptedFile, readFileSync(encryptedFile, 'utf8') + widgets);
  run('scripts/build.mjs');
  run('scripts/check-output.mjs');
  const read = (file) => readFileSync(join(dist, file), 'utf8');
  const article = read(`posts/${id}/encrypted/index.html`);
  assert.match(article, /data-enc=/);
  assert.match(article, /<html lang="en-US"/);
  assert.match(article, /@font-face[^<]*KaTeX_/);
  assert.ok(!article.includes('x=1'), 'encrypted formula leaked to HTML');
  assert.match(read(`posts/${hidden}/nested/index.html`), /name="robots" content="noindex/);
  const index = read('index.html');
  assert.ok(!index.includes('KaTeX_'), 'home should omit formula CSS');
  assert.ok(index.includes(`${base}/posts/${id}/encrypted/`), 'encrypted card omitted from fixture homepage');
  assert.ok(!index.includes(hidden), 'hidden card leaked into homepage');
  const search = read('search.json');
  const entry = JSON.parse(search).find(({ url }) => url === `${base}/posts/${id}/encrypted/`);
  assert.ok(entry);
  assert.equal(entry.text, '');
  assert.equal(entry.description, '');
  const rss = read('rss.xml');
  const sitemap = readdirSync(dist).filter((file) => /^sitemap-\d+\.xml$/.test(file)).map(read).join('');
  assert.ok(sitemap.includes(`${base}/posts/${id}/encrypted/`));
  for (const surface of [article, index, read('posts/index.html'), search, rss]) {
    for (const secret of [password, summary, body]) assert.ok(!surface.includes(secret), `fixture secret ${secret} leaked`);
  }
  for (const surface of [search, rss, sitemap]) {
    assert.ok(!surface.includes(hidden));
    assert.ok(!surface.includes(draft));
  }
  for (const extension of ['md', 'mdx']) {
    const html = read(`posts/${id}/widgets-${extension}/index.html`);
    assert.match(html, /data-aw-tabs/);
    assert.match(html, /data-aw-render="mermaid"/);
    assert.match(html, /data-aw-source[^>]*><pre/);
    assert.match(html, /href="\/notebook\/about\/"/);
    assert.match(html, /<strong>Markdown inside a note\.<\/strong>/);
    const featured = html.match(/<section[^>]*data-sidebar-section="featured"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    if (extension === 'md') {
      assert.ok(featured, 'custom sidebar recommendation missing');
      assert.deepEqual([...featured.matchAll(/href="([^"]*)"/g)].map((match) => match[1]), [`${base}/posts/${id}/widgets-mdx/`]);
    } else {
      assert.equal(featured, undefined, 'empty sidebarPosts must hide featured card');
    }
  }
  if (browserChecks) {
    const result = spawnSync(process.execPath, ['scripts/browser-smoke.mjs'], {
      env: { ...env, BLOG_SMOKE_OUT_DIR: dist, BLOG_WIDGET_FIXTURE: id, BLOG_WIDGET_PASSWORD: password },
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.error?.message ?? `${result.stdout}\n${result.stderr}`);
    process.stdout.write(result.stdout);
  }
  const pagefindEnv = { ...env, PUBLIC_SEARCH_PROVIDER: 'pagefind' };
  run('scripts/build.mjs', pagefindEnv);
  run('scripts/check-output.mjs', pagefindEnv);
  assert.throws(() => read('search.json'), { code: 'ENOENT' });
  const fragmentDir = join(dist, 'pagefind', 'fragment');
  const fragments = readdirSync(fragmentDir).map((file) =>
    gunzipSync(readFileSync(join(fragmentDir, file))).toString('utf8').replaceAll('\u200b', ''),
  );
  assert.ok(fragments.some((fragment) => fragment.includes(`${base}/posts/${id}/encrypted/`) && fragment.includes('Encrypted fixture')));
  assert.ok(fragments.some((fragment) => fragment.includes(`${base}/posts/${id}/widgets-md/`)));
  for (const fragment of fragments) {
    for (const excluded of [password, summary, body, hidden, draft]) assert.ok(!fragment.includes(excluded), `Pagefind exposed ${excluded}`);
    assert.ok(!fragment.includes('Hidden fixture') && !fragment.includes('Draft fixture'));
  }
  console.log('Encrypted, hidden, Pagefind and MD/MDX widget integration checks passed.');
} finally {
  rmSync(dir, { recursive: true });
  rmSync(dist, { recursive: true });
}

// Integration test: exercises real content loading, routing, SSR metadata and public feeds.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
const externalCases = [
  { name: 'external', options: 'sticky: 1000000' },
  { name: 'external-hidden', options: 'sticky: 1000000\nhidden: true' },
  { name: 'external-off-home', options: 'sticky: 1000000\nhome: false' },
  { name: 'external-unpinned', options: '' },
  { name: 'external-draft', options: 'sticky: 1000000\ndraft: true' },
];
const externalTaxonomy = `${id}-external-taxonomy`;
const origin = 'https://theme-check.github.io';
const base = '/notebook';
const browserChecks = Boolean(process.env.PLAYWRIGHT_MODULE);
const env = {
  ...process.env, PUBLIC_SEARCH_PROVIDER: 'local', SITE_URL: `${origin}${base}/`,
  PUBLIC_COMMENT_PROVIDER: browserChecks ? 'twikoo' : 'none',
  PUBLIC_TWIKOO_ENV_ID: 'https://comments.example.com/',
};
const widgets = `
## Widget examples

:::note[Widget fixture]{type=tip}

**Markdown inside a note.**

[Link in note](/about/) and $a^2+b^2$.

$$
x^2+y^2=z^2
$$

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

:::::fold[Copy this example]

\`\`\`markdown
:::note[Example]
::video[Example]{src="/example.webm" poster="/example.webp"}
:::
\`\`\`

:::::

:radio[Selected]{checked}

:::fold[Fixture details]

Fold body.

:::

:spoiler[Hidden ending]

按 :kbd[Enter] 确认。:checkbox[Checked]{checked} :label[Published]{type="tip"} :bubble[Info]{text="More"}

:typeit[Typing sample]

::p[Centered paragraph]{align="center"}

:::chatbox{title="Plans"}
::chat[Ready at **05:10**?]{name="A"}
::chat[Yes]{me}
:::

::button[Read more]{href="/about/"}

## Sample gallery

:::gallery[Gallery]

::img[Sample image]{src="/favicon.svg" caption="Icon"}

:::

::::timeline[Events]

:::timenode[05:10 · First entry]

Timeline body.

:::

::::

::audio[Audio controls]{src="https://media.example.com/example.mp3"}

::video[Video controls]{src="https://media.example.com/example.mp4"}

::github[Astro repository]{repo="withastro/astro"}

::link[About]{href="/about/"}

::bilibili[Bilibili fixture]{id="BV1GJ411x7h7"}

\`\`\`mermaid Fixture diagram
flowchart LR
 A[Write] --> B[Publish]
\`\`\`

:::fold[Advanced layout]

\`\`\`mermaid Explicit ELK
---
config:
  layout: elk
---
flowchart TD
 A --> B
\`\`\`

:::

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

:::fold[Hidden chart]

\`\`\`chart Nested graph
{"type":"line","data":{"labels":["A","B"],"datasets":[{"data":[1,2]}]}}
\`\`\`

:::
`;

const run = (script, buildEnv = env) => {
  const result = spawnSync(process.execPath, [script, '--out-dir', dist], { env: buildEnv, encoding: 'utf8' });
  assert.equal(result.status, 0, result.error?.message ?? `${result.stdout}\n${result.stderr}`);
};

const moment = join('src', 'content', 'moments', id + '.md');
const nonpublic = ['draft', 'hidden'].map(key => ({ key, file: moment + '.' + key + '.md' }));
mkdirSync(dir);
try {
  mkdirSync(join('src', 'content', 'moments'), { recursive: true });
  for (const { key, file } of nonpublic)
    writeFileSync(file, '---\ndate: 2099-01-01\n' + key + ': true\n---\nInvisibleMomentFixture\n');
  writeFileSync(moment, '---\ndate: 2026-01-01\nbilibili: BV14m421u7RQ\n---\n\n:label[Moment fixture]{type="tip"}\n');
  writeFileSync(join(dir, 'encrypted.md'), `---\ntitle: Encrypted fixture\ndate: 2026-01-01\nlang: en-US\npinned: true\nsticky: 1000000\nencrypted: true\npassword: ${password}\ndescription: ${summary}\n---\n\n## ${body}\n\nAn inline formula $x=1$.\n`);
  writeFileSync(join(dir, 'hidden.md'), `---\ntitle: Hidden fixture\ndate: 2026-01-01\nslug: ${hidden}/nested\nabbrlink: 42\nhidden: true # comment\ncategory: invisible-category-${id}\ntags: [invisible-tag-${id}]\n---\n\nHidden fixture body\n`);
  writeFileSync(join(dir, 'draft.md'), `---\ntitle: Draft fixture\ndate: 2026-01-01\nslug: ${draft}\ndraft: true\n---\n\nDraft fixture body\n`);
  for (const { name, options } of externalCases) {
    writeFileSync(join(dir, `${name}.md`), `---\ntitle: ${id}-${name}\nslug: ${id}/${name}\ndate: 2026-01-01T12:00:00Z\nexternal: https://external.example.com/${id}/${name}/\ncategory: ${externalTaxonomy}\ntags: [${externalTaxonomy}]\nseries: ${externalTaxonomy}\n${options}\n---\nExternal fixture body.\n`);
  }
  for (const extension of ['md', 'mdx']) {
    const sample = extension === 'md' ? widgets : widgets.replace('chart Fixture', 'chartjs Fixture').replace('abc Fixture', 'score Fixture');
    writeFileSync(join(dir, `widgets.${extension}`), `---\ntitle: Widgets ${extension}\nslug: ${id}/widgets-${extension}\ndate: 2026-01-01\nhome: false\nsidebarPosts: ${extension === 'md' ? `["${id}/widgets-mdx", "${hidden}/nested", "${draft}", "${id}/external", "missing-post", "${id}/widgets-md", "${id}/widgets-mdx"]` : '[]'}\n---\n${sample}`);
  }
  // Keep interactive content inside the encrypted payload through the normal article route.
  const encryptedFile = join(dir, 'encrypted.md');
  writeFileSync(encryptedFile, readFileSync(encryptedFile, 'utf8') + widgets);
  run('scripts/build.mjs');
  run('scripts/check-output.mjs');
  const read = (file) => readFileSync(join(dist, file), 'utf8');
  const momentPage = read('moments/index.html');
  for (const html of [momentPage, read('index.html'), read('search.json')])
    assert.ok(!html.includes('InvisibleMomentFixture'));
  const hiddenPage = read('posts/' + hidden + '/nested/index.html');
  assert.ok(!hiddenPage.includes('/categories/invisible-category-') && !hiddenPage.includes('/tags/invisible-tag-'));
  assert.match(momentPage, /<iframe[^>]+player\.bilibili\.com[^>]+BV14m421u7RQ[^>]+autoplay=0[^>]+loading="lazy"/);
  assert.doesNotMatch(momentPage, /data-aw-play/);
  assert.ok(momentPage.includes('data-aw-styles') && momentPage.includes('class="aw-label"'));
  const article = read(`posts/${id}/encrypted/index.html`);
  const schemas = [...article.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
    .map((match) => JSON.parse(match[1]));
  if (schemas.length) {
    assert.deepEqual(schemas.map((entry) => entry['@type']), ['WebSite', 'BlogPosting']);
    for (const entry of schemas) assert.equal(entry['@context'], 'https://schema.org');
  }
  assert.match(article, /data-enc=/);
  assert.match(article, /data-aw-styles/);
  assert.doesNotMatch(article, /<iframe[^>]*player\.bilibili|<img[^>]+class="aw-diagram"/);
  assert.doesNotMatch(article, /<figure[^>]*data-aw-render=|Fixture diagram/);
  assert.doesNotMatch(read(`posts/${hidden}/nested/index.html`), /data-aw-styles|\.aw-generated/);
  assert.match(article, /<html lang="en-US"/);
  assert.match(article, /@font-face[^<]*KaTeX_/);
  assert.ok(!article.includes('x=1'), 'encrypted formula leaked to HTML');
  assert.match(read(`posts/${hidden}/nested/index.html`), /name="robots" content="noindex/);
  const index = read('index.html');
  assert.ok(!index.includes('KaTeX_'), 'home should omit formula CSS');
  assert.ok(index.includes(`${base}/posts/${id}/encrypted/`), 'encrypted card omitted from fixture homepage');
  assert.ok(!index.includes(hidden), 'hidden card leaked into homepage');
  const externalHref = `https://external.example.com/${id}/external/`;
  const externalAnchor = (index.match(/<a\b[^>]*>/g) ?? []).find((anchor) => anchor.includes(`href="${externalHref}"`));
  assert.ok(externalAnchor, 'external pinned card missing');
  assert.match(externalAnchor, /target="_blank"/);
  assert.match(externalAnchor, /rel="noopener noreferrer"/);
  assert.doesNotMatch(externalAnchor, /data-astro-prefetch/);
  assert.ok(index.indexOf(`>${id}-external</h2>`) < index.indexOf('>Encrypted fixture</h2>'), 'same-weight pinned cards must use the full publication date');
  for (const { name } of externalCases.slice(1)) {
    assert.ok(!index.includes(`${id}-${name}`), `${name} card leaked into homepage`);
  }
  for (const { name } of externalCases) {
    assert.ok(!existsSync(join(dist, 'posts', id, name)), `${name} generated a local article`);
  }
  for (const section of ['categories', 'tags', 'series']) {
    assert.ok(!existsSync(join(dist, section, externalTaxonomy)), `external card generated a ${section} page`);
  }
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
  for (const surface of [article, read('posts/index.html'), read('archive/index.html'), read('categories/index.html'), read('tags/index.html'), read('series/index.html'), search, rss, sitemap]) {
    for (const { name } of externalCases) {
      assert.ok(!surface.includes(`${id}-${name}`), `${name} leaked into a public article surface`);
      assert.ok(!surface.includes(`${id}/${name}/`), `${name} link leaked into a public article surface`);
    }
  }
  for (const surface of [search, rss, sitemap]) {
    assert.ok(!surface.includes(hidden));
    assert.ok(!surface.includes(draft));
  }
  for (const extension of ['md', 'mdx']) {
    const html = read(`posts/${id}/widgets-${extension}/index.html`);
    assert.match(html, /data-aw-tabs/);
    assert.ok(html.includes('05:10 · First entry'), extension + ' time in heading');
    assert.ok(html.includes('<strong>05:10</strong>'), extension + ' time in chat');
    assert.match(html, /class="aw-chat"[^>]* data-me(?:[=> ])/, extension + ' chat direction');
    assert.ok(html.includes('href="/notebook/about/">Link in note</a>'), extension + ' nested links');
    assert.ok(html.includes('class="katex"'), extension + ' inline math');
    assert.ok(html.includes('class="katex-display"'), extension + ' block math');
    assert.ok(html.includes('KaTeX_'), extension + ' math styles');
    assert.match(html, /type="radio" checked(?:=""|="true")? disabled/);
    assert.match(html, /<summary>Copy this example<\/summary>/);
    assert.doesNotMatch(html, /<p>:{3,}<\/p>|<video[^>]+example\.webm/);
    assert.match(html, /data-aw-styles/);
    assert.match(html, /<figure[^>]*data-aw-render="chart"/);
    assert.match(html, /<figure[^>]*data-aw-render="abc"/);
    assert.match(html, /src="\/notebook\/favicon.svg"/);
    assert.equal(html.match(/<iframe[^>]+loading="lazy"/g)?.length, 1);
    assert.doesNotMatch(html, /data-aw-play/);
    assert.match(html, /<figure[^>]*data-aw-render="mermaid"/);
    assert.equal(html.match(/<img[^>]+class="aw-diagram"/g)?.length, 2, extension + ' static diagrams');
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
    for (const excluded of [password, summary, body, hidden, draft, ...externalCases.map(({ name }) => `${id}/${name}/`)]) assert.ok(!fragment.includes(excluded), `Pagefind exposed ${excluded}`);
    assert.ok(!fragment.includes('InvisibleMomentFixture'));
    assert.ok(!fragment.includes('Hidden fixture') && !fragment.includes('Draft fixture'));
  }
  console.log('Encrypted, hidden, external cards, Pagefind and MD/MDX widget integration checks passed.');
} finally {
  for (const { file } of nonpublic) rmSync(file, { force: true });
  rmSync(moment, { force: true });
  rmSync(dir, { recursive: true });
  rmSync(dist, { recursive: true });
}

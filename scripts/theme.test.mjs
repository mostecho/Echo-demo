import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import ts from 'typescript';
import sharp from 'sharp';
import { unified } from '@astrojs/markdown-remark';
import remarkDirective from 'remark-directive';
import remarkArticleWidgets, { chartConfig } from './remark-article-widgets.mjs';
import { resolveSite } from './site-settings.mjs';
import { scanPosts } from './content-ids.mjs';
import remarkSitePaths from './remark-site-paths.mjs';
import { commentProblems, commentSettings } from '../src/lib/comment-settings.mjs';
import { optimizeImages } from './optimize-images.mjs';
import { resolvePersonality } from '../src/lib/personality.ts';
import { fitAlgoliaRecord } from './search-index.mjs';

test('external card URLs accept only complete HTTP and HTTPS addresses', async () => {
  const source = readFileSync(new URL('../src/content.config.ts', import.meta.url), 'utf8')
    .replace("import { defineCollection } from 'astro:content';", 'const defineCollection = (collection) => collection;')
    .replace("import { glob } from 'astro/loaders';", 'const glob = (options) => options;')
    .replace("'astro/zod'", JSON.stringify(import.meta.resolve('astro/zod')))
    .replace("'../scripts/content-ids.mjs'", JSON.stringify(new URL('./content-ids.mjs', import.meta.url).href));
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  const { collections } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
  const article = { title: 'External card', date: '2026-12-16', sticky: 10 };
  assert.ok(collections.posts.schema.safeParse(article).success);
  for (const external of ['https://docs.example.com/guide/?lang=zh#start', 'http://example.com/']) {
    assert.equal(collections.posts.schema.parse({ ...article, external }).external, external);
  }
  for (const external of ['', '/guide/', 'javascript:alert(1)', 'mailto:hello@example.com', 'ftp://example.com/', 'data:text/html,hello']) {
    assert.equal(collections.posts.schema.safeParse({ ...article, external }).success, false, external);
  }
});

test('Algolia keeps stable IDs and fits UTF-8 text in the record budget', () => {
  const doc = { id: 'post:sample', title: '示例', text: '汉🙂"\\'.repeat(2500) };
  const record = fitAlgoliaRecord(doc);
  assert.equal(record.objectID, doc.id);
  assert.equal(record.title, doc.title);
  assert.ok(record.text.length < doc.text.length && doc.text.startsWith(record.text));
  assert.ok(record.text.isWellFormed());
  assert.ok(Buffer.byteLength(JSON.stringify(record)) <= 9500);
  assert.deepEqual(fitAlgoliaRecord({ ...doc, text: '' }), { ...doc, text: '', objectID: doc.id });
  assert.throws(() => fitAlgoliaRecord({ ...doc, title: '汉'.repeat(3500) }), /元数据/);
});

test('personality cards derive 16 profiles and respect explicit overrides', () => {
  const groups = ['INTJ INTP ENTJ ENTP', 'INFJ INFP ENFJ ENFP', 'ISTJ ISFJ ESTJ ESFJ', 'ISTP ISFP ESTP ESFP'];
  const colors = new Set();
  for (const group of groups) {
    const profiles = group.split(' ').map(type => resolvePersonality({ type }));
    for (const profile of profiles) {
      assert.ok(profile.name);
      assert.ok(profile.image.includes(`/avatars/${profile.type.toLowerCase()}-`));
      assert.ok(profile.url.endsWith(`/ch/${profile.type.toLowerCase()}-人格`));
      assert.equal(profile.color, profiles[0].color);
    }
    colors.add(profiles[0].color);
  }
  assert.equal(colors.size, 4);
  assert.equal(resolvePersonality({ type: ' infp-t ' }).name, '调停者');
  const custom = resolvePersonality({ type: 'ENFJ-A', image: '/portrait.svg', name: '小海', url: '' });
  assert.equal(custom.image, '/portrait.svg');
  assert.equal(custom.name, '小海');
  assert.equal(custom.url, '');
  assert.equal(resolvePersonality({ type: 'custom' }).image, undefined);
  assert.equal(resolvePersonality({ type: ' ' }), null);
  assert.equal(resolvePersonality(null), null);
});

const settings = (vars) => commentSettings((key, fallback = '') => vars[key] ?? fallback);
const runScript = (script, args, cwd) => spawnSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], { cwd, encoding: 'utf8' });

test('formal deployments normalize root and project URLs, and reject placeholders', () => {
  assert.deepEqual(resolveSite('https://theme-check.github.io/Notebook/'), {
    origin: 'https://theme-check.github.io', base: '/Notebook', url: 'https://theme-check.github.io/Notebook/', configured: true,
  });
  assert.equal(resolveSite('https://blog.monstecho.cn').base, '/');
  assert.equal(resolveSite(undefined).configured, false);
  for (const url of [undefined, 'http://localhost:4321', 'https://example.com', 'https://127.0.0.1', 'https://blog.monstecho.cn/?x=1', 'https://admin@blog.monstecho.cn', 'https://theme-check.github.io/foo%2Fbar']) {
    assert.throws(() => resolveSite(url, { required: true }), /SITE_URL/);
  }
});

test('root-relative Markdown links mount once; external and hash links are preserved', () => {
  const tree = { type: 'root', children: [
    { type: 'link', url: '/posts/a/#title' }, { type: 'image', url: '/img/a.webp' },
    { type: 'definition', url: '//cdn.site.net/a' }, { type: 'link', url: '#heading' },
    { type: 'mdxJsxTextElement', attributes: [{ type: 'mdxJsxAttribute', name: 'src', value: '/img/a.svg' }] },
  ] };
  remarkSitePaths({ base: '/notes' })(tree);
  assert.deepEqual(tree.children.slice(0, 4).map((node) => node.url), ['/notes/posts/a/#title', '/notes/img/a.webp', '//cdn.site.net/a', '#heading']);
  assert.equal(tree.children[4].attributes[0].value, '/notes/img/a.svg');
});

test('taxonomy links match Astro routes for plus signs, Chinese names and mount paths', async () => {
  const source = readFileSync(new URL('../src/lib/paths.ts', import.meta.url), 'utf8')
    .replaceAll('import.meta.env.BASE_URL', JSON.stringify('/notebook/'));
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  const { taxonomyPath, taxonomySlug } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
  assert.equal(taxonomyPath('categories', 'C++'), '/notebook/categories/C++/');
  assert.equal(taxonomyPath('tags', 'C++标准库'), '/notebook/tags/C++%E6%A0%87%E5%87%86%E5%BA%93/');
  assert.equal(taxonomyPath('series', 'View Transitions'), '/notebook/series/View%20Transitions/');
  assert.equal(taxonomySlug('UI/UX'), 'UI~2FUX');
  assert.equal(taxonomySlug('C#'), 'C~23');
  assert.equal(taxonomyPath('tags', 'C#'), '/notebook/tags/C~23/');
  assert.equal(taxonomyPath('categories', 'UI/UX'), '/notebook/categories/UI~2FUX/');
  assert.equal(taxonomyPath('tags', '100%'), '/notebook/tags/100~25/');
  assert.notEqual(taxonomyPath('tags', 'UI/UX'), taxonomyPath('tags', 'UI~2FUX'));
  for (const name of ['C++', '中文', 'UI/UX', 'C#', '100%', 'A?B', 'C:\\notes', '...', 'name. ']) {
    const slug = taxonomySlug(name);
    assert.ok(!/[<>:"/\\|?*]|[. ]$/.test(slug), name);
    assert.equal(decodeURIComponent(taxonomyPath('tags', name).split('/').at(-2)), slug);
  }
});

test('music links accept supported NetEase routes and reject invalid song IDs', async () => {
  const source = readFileSync(new URL('../src/lib/music.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  const { musicURL, netEaseSongId, metingTrack } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
  for (const link of [
    'https://music.163.com/#/song?id=2076446373',
    'https://music.163.com/song?id=2076446373&userid=123',
    'https://y.music.163.com/m/song?id=2076446373',
  ]) assert.equal(netEaseSongId(link), '2076446373');
  for (const link of [
    'https://music.163.com.evil.test/song?id=1', 'https://music.163.com/playlist?id=1',
    'https://music.163.com/song?id=bad', 'https://music.163.com/song?id=123456789012345678901',
    'javascript:alert(1)', 'not a URL',
  ]) assert.equal(netEaseSongId(link), undefined);
  assert.equal(musicURL('/audio/music.mp3', new URL('https://blog.test/notebook/')), 'https://blog.test/audio/music.mp3');
  for (const value of [undefined, '', {}, 'javascript:alert(1)', 'data:audio/mp3;base64,abc']) assert.equal(musicURL(value), undefined);
  assert.deepEqual(metingTrack([{ title: '歌名', author: '作者', url: 'https://audio.test/music.mp3', pic: 'https://audio.test/cover.jpg' }]), {
    name: '歌名', artist: '作者', url: 'https://audio.test/music.mp3', cover: 'https://audio.test/cover.jpg',
  });
  assert.deepEqual(metingTrack([{ name: '<b>Title</b>', artist: 'Artist', url: 'https://audio.test/a', cover: 'javascript:alert(1)' }]), {
    name: '<b>Title</b>', artist: 'Artist', url: 'https://audio.test/a', cover: undefined,
  });
  for (const data of [null, {}, [], [null], [{ url: 'javascript:alert(1)' }]]) assert.equal(metingTrack(data), undefined);
});

test('nested posts use the same slug priority and parse YAML hidden values', () => {
  const dir = mkdtempSync(join(tmpdir(), 'blog-post-ids-'));
  try {
    const nested = join(dir, 'Nested Dir');
    mkdirSync(nested);
    writeFileSync(join(nested, 'A.md'), '---\r\nslug: custom/path\r\nabbrlink: 42\r\nhidden: true # excluded from listings\r\n---\r\nText');
    writeFileSync(join(nested, '你好 World.mdx'), '---\ntitle: Test\n---\nText');
    writeFileSync(join(dir, 'legacy.md'), '---\nabbrlink: 42\n---\nText');
    const posts = Object.fromEntries([...scanPosts(dir)].map((post) => [post.entry, post]));
    assert.equal(posts['Nested Dir/A.md'].id, 'custom/path');
    assert.equal(posts['Nested Dir/A.md'].data.hidden, true);
    assert.equal(posts['Nested Dir/你好 World.mdx'].id, 'nested-dir/你好-world');
    assert.equal(posts['legacy.md'].id, '42');
  } finally { rmSync(dir, { recursive: true }); }
});

test('comments are opt-in and validate the Twikoo endpoint', () => {
  assert.deepEqual(commentProblems(settings({})), []);
  assert.match(commentProblems(settings({ PUBLIC_COMMENT_PROVIDER: 'giscus' }))[0], /未知/);
  assert.match(commentProblems(settings({ PUBLIC_COMMENT_PROVIDER: 'twikoo' }))[0], /PUBLIC_TWIKOO_ENV_ID/);
  for (const envId of ['tcb-env-123', 'https://comments.example.com/']) {
    assert.deepEqual(commentProblems(settings({ PUBLIC_COMMENT_PROVIDER: ' TWIKOO ', PUBLIC_TWIKOO_ENV_ID: envId })), []);
  }
  assert.match(commentProblems(settings({ PUBLIC_COMMENT_PROVIDER: 'twikoo', PUBLIC_TWIKOO_ENV_ID: 'ftp://example.com' }))[0], /HTTP/);
});

test('new-post serializes special YAML values and accepts boolean flags before the filename', () => {
  const dir = mkdtempSync(join(tmpdir(), 'blog-new-post-'));
  try {
    const title = '标题: # 示例\n第二行 "引号"';
    const result = runScript('./new-post.mjs', ['--draft', '--mdx', 'hello', '--title', title, '--category', 'true'], dir);
    assert.equal(result.status, 0, result.stderr);
    const [post] = [...scanPosts(join(dir, 'src/content/posts'))];
    assert.equal(post.data.title, title);
    assert.equal(post.data.category, 'true');
    assert.equal(post.data.draft, true);
    assert.equal(post.entry, 'hello.mdx');
    assert.equal(typeof post.data.date, 'string');
    assert.notEqual(runScript('./new-post.mjs', ['hello'], dir).status, 0, 'same route across md and mdx must be rejected');
    assert.notEqual(runScript('./new-post.mjs', ['HELLO'], dir).status, 0, 'case-normalized routes must be unique');
    for (const args of [['missing', '--title'], ['missing', '--title', '--draft'], ['missing', '--unknown'], ['one', 'two']]) {
      assert.notEqual(runScript('./new-post.mjs', args, dir).status, 0);
    }
    assert.deepEqual(readdirSync(join(dir, 'src/content/posts')), ['hello.mdx']);
  } finally { rmSync(dir, { recursive: true }); }
});

test('setup preserves valid TypeScript, supports repeated runs and rejects invalid input before writing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'blog-setup-'));
  const file = join(dir, 'src/config.ts');
  try {
    mkdirSync(join(dir, 'src'));
    const original = readFileSync(new URL('../src/config.ts', import.meta.url), 'utf8');
    writeFileSync(file, original);
    for (const args of [['--title', '--name', 'Example'], ['--title', 'Example', '--hue', 'bad'], ['--hue=-1'], ['--hue', '361'], ['--title', '']]) {
      assert.notEqual(runScript('./setup.mjs', args, dir).status, 0);
      assert.equal(readFileSync(file, 'utf8'), original);
    }
    const title = '标题\n"引号" \\ 路径\r\u2028结束';
    let result = runScript('./setup.mjs', ['--yes', '--title', title, '--name', "O'Reilly", '--hue', '225'], dir);
    assert.equal(result.status, 0, result.stderr);
    let updated = readFileSync(file, 'utf8');
    assert.deepEqual(ts.createSourceFile(file, updated, ts.ScriptTarget.Latest, true).parseDiagnostics, []);
    assert.ok(updated.includes(`env('PUBLIC_BLOG_TITLE', ${JSON.stringify(title).replace(/\u2028/g, '\\u2028')})`));
    assert.match(updated, /accentHue: 225/);
    result = runScript('./setup.mjs', ['--title', '第二次', '--hue', '360'], dir);
    assert.equal(result.status, 0, result.stderr);
    updated = readFileSync(file, 'utf8');
    assert.ok(updated.includes(`env('PUBLIC_BLOG_TITLE', "第二次")`));
    assert.match(updated, /accentHue: 0,/);
    assert.match(updated, /name: "O'Reilly"/);
    assert.deepEqual(ts.createSourceFile(file, updated, ts.ScriptTarget.Latest, true).parseDiagnostics, []);
  } finally { rmSync(dir, { recursive: true }); }
});

test('gallery rebuilds replaced originals, uses oriented dimensions and preserves edited metadata', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'blog-gallery-'));
  const sourceDir = join(dir, 'originals');
  const outputDir = join(dir, 'photos');
  const manifest = join(dir, 'data/photos.json');
  const options = { sourceDir, outputDir, manifest };
  try {
    mkdirSync(sourceDir);
    const input = join(sourceDir, 'portrait.jpg');
    await sharp({ create: { width: 40, height: 20, channels: 3, background: '#e04030' } }).withMetadata({ orientation: 6 }).jpeg().toFile(input);
    await optimizeImages(options);
    const first = JSON.parse(readFileSync(manifest, 'utf8'))[0];
    assert.deepEqual([first.w, first.h], [20, 40]);
    const output = join(outputDir, `${first.id}-sm.webp`);
    let meta = await sharp(output).metadata();
    assert.deepEqual([meta.width, meta.height], [20, 40]);
    const modified = statSync(output).mtimeMs;
    writeFileSync(manifest, JSON.stringify([{ ...first, title: '我的标题', artist: '作者', album: '相册', desc: '说明' }]));
    await optimizeImages(options);
    assert.equal(statSync(output).mtimeMs, modified, 'unchanged sources should reuse outputs');

    await sharp({ create: { width: 30, height: 10, channels: 3, background: '#3060e0' } }).jpeg().toFile(input);
    await optimizeImages(options);
    const replaced = JSON.parse(readFileSync(manifest, 'utf8'))[0];
    assert.notEqual(replaced.sourceHash, first.sourceHash);
    assert.equal(replaced.id, first.id);
    assert.deepEqual([replaced.title, replaced.artist, replaced.album, replaced.desc], ['我的标题', '作者', '相册', '说明']);
    meta = await sharp(output).metadata();
    assert.deepEqual([meta.width, meta.height], [30, 10]);
    assert.notEqual(replaced.color, first.color);
    rmSync(output);
    await optimizeImages(options);
    assert.ok(statSync(output).isFile(), 'missing derivative must be rebuilt');
  } finally { rmSync(dir, { recursive: true }); }
});

test('article widgets preserve Markdown, root-mounted URLs and safe fallbacks', async () => {
  const renderer = await unified({
    remarkPlugins: [remarkDirective, [remarkArticleWidgets, { base: '/notebook/' }]],
  }).createRenderer({ syntaxHighlight: false });
  const { code } = await renderer.render([
    ':::note[Notice]{type=warning}', '', '**Body**', '', ':::',
    '', '::link[About]{href="/about/"}',
    '', '::link[Unsafe]{href="javascript:alert(1)"}',
    '', '::github[Repository]{repo="withastro/astro"}',
    '', '::gitea[Custom]{repo="team/sample" host="https://forge.example.com"}',
    '', '::youtube[Video]{id="dQw4w9WgXcQ"}',
    '', '::youtube[Invalid]{id="bad"}',
    '', ':::unknown[Title]', '', 'Keep this paragraph.', '', ':::',
    '', '`::link[Literal]{href="/about/"}`',
  ].join('\n'));
  assert.match(code, /<aside[^>]+data-tone="warning"/);
  assert.match(code, /<strong>Body<\/strong>/);
  assert.match(code, /href="\/notebook\/about\/"/);
  assert.match(code, /href="https:\/\/github.com\/withastro\/astro"/);
  assert.match(code, /href="https:\/\/forge.example.com\/team\/sample"/);
  assert.match(code, /data-aw-embed="https:\/\/www.youtube-nocookie.com\/embed\//);
  assert.doesNotMatch(code, /<iframe|javascript:/);
  assert.match(code, /视频编号无效/);
  assert.match(code, /Keep this paragraph/);
  assert.match(code, /<code>::link/);
});

test('chart presets require a valid chart type and at least one dataset', () => {
  const config = { type: 'bar', data: { labels: ['A'], datasets: [{ data: [1] }] } };
  assert.deepEqual(chartConfig(JSON.stringify(config)), config);
  for (const source of ['', '{}', 'null', '{"type":"bar","data":{"datasets":[]}}', '{"type":"constructor"}']) {
    assert.throws(() => chartConfig(source));
  }
});

test('Devicon resolves short names, aliases and combined skills', async () => {
  const { skillIcons } = await import('../src/lib/skill-icons.ts');
  const keys = (label) => skillIcons(label).map((icon) => icon.key);
  assert.deepEqual(keys('JS / Node.js'), ['javascript', 'nodejs']);
  assert.deepEqual(keys('HTML & CSS'), ['html5', 'css3']);
  assert.deepEqual(keys('C / C++'), ['c', 'cplusplus']);
  assert.deepEqual(keys('Rust'), ['rust']);
  assert.deepEqual(keys('unknown skill'), []);
});

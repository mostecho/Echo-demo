import { stagedBuild } from './staged-build.mjs';
import assert from 'node:assert/strict';
import {
  existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync,
  symlinkSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import ts from 'typescript';
import sharp from 'sharp';
import { satteri } from '@astrojs/markdown-satteri';
import { mdxToJs } from 'satteri';
import math from './remark-math-usage.mjs';
import diagrams from '../src/lib/diagrams.mjs';
import articleWidgets, { chartConfig, taskLabels } from './remark-article-widgets.mjs';
import { resolveSite } from './site-settings.mjs';
import { postRouteErrors, scanPosts } from './content-ids.mjs';
import sitePaths from './remark-site-paths.mjs';
import { commentProblems, commentSettings } from '../src/lib/comment-settings.mjs';
import { optimizeImages } from './optimize-images.mjs';
import { careerLayout } from '../src/lib/career.ts';
import { resolvePersonality } from '../src/lib/personality.ts';
import { fitAlgoliaRecord } from './search-index.mjs';

test('external card URLs accept only complete HTTP and HTTPS addresses', async () => {
  const source = readFileSync(new URL('../src/content.config.ts', import.meta.url), 'utf8')
    .replace("import { defineCollection } from 'astro:content';", 'const defineCollection = (collection) => collection;')
    .replace("import { glob } from 'astro/loaders';", 'const glob = (options) => options;')
    .replace("'./lib/content-fields.mjs'", JSON.stringify(new URL('../src/lib/content-fields.mjs', import.meta.url).href))
    .replace("'astro/zod'", JSON.stringify(import.meta.resolve('astro/zod')))
    .replace("'../scripts/content-ids.mjs'", JSON.stringify(new URL('./content-ids.mjs', import.meta.url).href));
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  const { collections } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
  const article = { title: 'External card', date: '2026-12-16', sticky: 10 };
  assert.ok(collections.posts.schema.safeParse(article).success);
  assert.deepEqual(collections.posts.schema.parse({ ...article, tags: ['旅行', '旅行'] }).tags, ['旅行']);
  assert.equal(collections.posts.schema.safeParse({ ...article, date: '2026-02-30' }).success, false);
  for (const key of ['draft', 'hidden']) {
    assert.equal(collections.moments.schema.parse({ date: article.date, [key]: true })[key], true);
  }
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

function cliFixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'echo cli '));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const write = (file, text = 'keep') => {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text);
  };
  write('src/lib/echo-cli.mjs', readFileSync(new URL('../src/lib/echo-cli.mjs', import.meta.url)));
  write('package.json', '{"version":"1.0.0"}');
  write('echo-theme.json', '{"version":"8.7.6"}');
  const run = (command, CI = '', agent = 'npm/10') => spawnSync(process.execPath, ['src/lib/echo-cli.mjs', command], {
    cwd: dir, env: { ...process.env, CI, NO_COLOR: '1', npm_config_user_agent: agent }, encoding: 'utf8',
  });
  return { dir, run, write };
}

test('CLI shows the installed theme version and explains incomplete dev installs', (t) => {
  const { run } = cliFixture(t);
  const install = run('install');
  assert.equal(install.status, 0, install.stderr);
  assert.match(install.stdout, /●●●●[\s\S]+version 8\.7\.6[\s\S]+github\.com\/mostecho\/Echo-demo/);
  assert.doesNotMatch(install.stdout, /\x1b/);
  assert.match(run('install', 'true').stdout, /^Echo v8\.7\.6 .+\n$/);
  const dev = run('dev');
  assert.equal(dev.status, 1);
  assert.match(dev.stderr, /npm ci --include=dev/);
  assert.match(run('install', '', 'pnpm/11').stdout, /pnpm run dev/);
  assert.match(run('dev', '', 'pnpm/11').stderr, /pnpm install --prod=false/);
});

test('clean checks active servers and symlinks before removing only generated directories', (t) => {
  const { dir, run, write } = cliFixture(t);
  const keep = ['src/content/posts/me.md', 'src/config.ts', '.env', 'output/theme-upgrade/last.json',
    'node_modules/astro/package.json', 'package-lock.json', 'public/upload.jpg', 'dist 2/index.html'];
  const generated = ['dist', '.astro', 'node_modules/.astro', 'node_modules/.vite'];
  for (const file of keep) write(file);
  for (const name of generated) write(name + '/marker');
  write('.astro/dev.json', JSON.stringify({ pid: process.pid }));
  assert.equal(run('clean').status, 1);
  assert.ok(existsSync(join(dir, 'dist/marker')));
  rmSync(join(dir, '.astro/dev.json'));
  const cache = join(dir, 'node_modules/.vite');
  rmSync(cache, { recursive: true });
  symlinkSync(join(dir, 'public'), cache, process.platform === 'win32' ? 'junction' : 'dir');
  assert.equal(run('clean').status, 1);
  assert.ok(existsSync(join(dir, 'dist/marker')));
  unlinkSync(cache);
  write('node_modules/.vite/marker');
  const cleaned = run('clean');
  assert.equal(cleaned.status, 0, cleaned.stderr);
  for (const name of generated) assert.ok(!existsSync(join(dir, name)));
  assert.equal(run('clean').status, 0);
  for (const file of keep) assert.equal(readFileSync(join(dir, file), 'utf8'), 'keep');
});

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

test('Markdown links and literal MDX attributes use the deployment path once', async () => {
  const mdastPlugins = [sitePaths({ base: '/notes' })];
  const renderer = await satteri({ mdastPlugins }).createRenderer({ syntaxHighlight: false });
  const { code } = await renderer.render([
    '[Post](/posts/a/#title) ![Photo](/img/a.webp) [CDN][origin] [Hash](#heading)',
    '', '[origin]: //cdn.site.net/a',
  ].join('\n'));
  for (const attr of ['href="/notes/posts/a/#title"', 'src="/notes/img/a.webp"', 'href="//cdn.site.net/a"', 'href="#heading"']) {
    assert.ok(code.includes(attr), attr);
  }
  const mdx = mdxToJs('<video src="/v.mp4" poster="/img/a.svg" />\n\n<a href={frontmatter.link}>Open</a>', { mdastPlugins });
  assert.ok(mdx.code.includes('/notes/v.mp4'));
  assert.ok(mdx.code.includes('/notes/img/a.svg'));
  assert.ok(mdx.code.includes('frontmatter.link'));
});

test('math loads styles only for rendered formulas and preserves literal examples', async () => {
  const renderer = await satteri({
    features: { math: true },
    hastPlugins: [math()],
  }).createRenderer({ syntaxHighlight: false });
  const plain = await renderer.render('`$x$`\n\n```txt\n$$y$$\n```');
  assert.ok(!plain.metadata.frontmatter.themeHasMath);
  assert.doesNotMatch(plain.code, /class="katex/);
  const formula = await renderer.render('$x^2$ and $y$\n\n```math\na + b\n```');
  assert.equal(formula.metadata.frontmatter.themeHasMath, true);
  assert.match(formula.code, /class="katex-display"/);
  assert.equal(formula.code.match(/<math /g)?.length, 3);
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

test('setup only clears social links on explicit request and preserves custom expressions', t => {
  const root = mkdtempSync(join(tmpdir(), 'echo-social-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'src'));
  const file = join(root, 'src/config.ts');
  const original = "export const authorConfig = {social: [{href: 'mailto:test@example.org'}] as SocialLink[]};";
  writeFileSync(file, original);
  assert.equal(runScript('./setup.mjs', ['--yes'], root).status, 0);
  assert.equal(readFileSync(file, 'utf8'), original);
  assert.equal(runScript('./setup.mjs', ['--clear-social'], root).status, 0);
  assert.match(readFileSync(file, 'utf8'), /social: \[\] as SocialLink/);
  const custom = 'export const authorConfig = {social: fromLocal()};';
  writeFileSync(file, custom);
  assert.notEqual(runScript('./setup.mjs', ['--clear-social'], root).status, 0);
  assert.equal(readFileSync(file, 'utf8'), custom);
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
    assert.ok(!existsSync(join(outputDir, first.id + '-lg.webp')));
    // Older gallery resolvers still construct the large URL unconditionally.
    writeFileSync(join(dirname(manifest), 'gallery.ts'), '// custom legacy resolver');
    await optimizeImages(options);
    assert.ok(existsSync(join(outputDir, first.id + '-lg.webp')));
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

function widgetRenderer(options) {
  return satteri({
    features: { directive: true },
    mdastPlugins: [articleWidgets(options)],
    hastPlugins: [diagrams(), taskLabels()],
  }).createRenderer({ syntaxHighlight: false });
}

test('article widgets preserve Markdown, root-mounted URLs and safe fallbacks', async () => {
  const renderer = await widgetRenderer({ base: '/notebook/' });
  const { code } = await renderer.render([
    ':::note[Notice]{type=warning}', '', '**Body**', '', ':::',
    '', ':radio[Selected]{checked} :radio[Other] :checkbox[Done]{checked}',
    '', '::link[About]{href="/about/"}',
    '', '::link[Unsafe]{href="javascript:alert(1)"}',
    '', '::github[Repository]{repo="withastro/astro"}',
    '', '::gitea[Custom]{repo="team/sample" host="https://forge.example.com"}',
    '', '::bilibili[Video]{id="BV14m421u7RQ"}',
    '', '::bvideo[Invalid]{id="bad"}',
    '', '::unsupported[Skip]{id="BV14m421u7RQ"}',
    '', ':::unknown[Title]', '', 'Keep this paragraph.', '', ':::',
    '', '`::link[Literal]{href="/about/"}`',
  ].join('\n'));
  assert.match(code, /<aside[^>]+data-tone="warning"/);
  assert.match(code, /type="radio" checked disabled/);
  assert.match(code, /type="radio" disabled/);
  assert.match(code, /type="checkbox" checked disabled/);
  assert.match(code, /<strong>Body<\/strong>/);
  assert.match(code, /href="\/notebook\/about\/"/);
  assert.match(code, /href="https:\/\/github.com\/withastro\/astro"/);
  assert.match(code, /href="https:\/\/forge.example.com\/team\/sample"/);
  assert.match(code, /data-aw-embed="https:\/\/player\.bilibili\.com\/player\.html/);
  assert.equal(code.match(/<iframe/g)?.length, 1);
  assert.match(code, /<iframe[^>]+player\.bilibili[^>]+loading="lazy"[^>]+allowfullscreen/);
  assert.doesNotMatch(code, /data-aw-play|javascript:/);
  assert.match(code, /视频编号无效/);
  assert.match(code, /Keep this paragraph/);
  assert.match(code, /<code>::link/);
});

test('cards keep one link and only prefetch site pages', async () => {
  const renderer = await widgetRenderer({ base: '/blog/' });
  const { code } = await renderer.render([
    '::link[Post]{href="/posts/hello/" cover="/photo.webp" desc="Summary"}',
    '::button[Home]{href="/"}',
    '::link[External]{href="https://example.org/" cover="javascript:bad"}',
    '::button[Download]{href="/assets/example.zip"}',
    '::button[Jump]{href="#heading"}',
    ':hideinline[Hidden text]',
    '::img[Photo]{src="/sample.webp" width=1280 height=960}',
  ].join('\n\n'));
  assert.equal(code.match(/<a /g)?.length, 5);
  assert.equal(code.match(/data-astro-prefetch="hover"/g)?.length, 2);
  assert.match(code, /href="\/blog\/posts\/hello\/"[^>]*data-astro-prefetch="hover"[^>]*>.*src="\/blog\/photo.webp".*Summary.*<\/a>/);
  assert.match(code, /href="\/blog\/"[^>]*data-astro-prefetch="hover"/);
  assert.doesNotMatch(code, /javascript:|aria-pressed/);
  assert.match(code, /data-aw-spoiler[^>]*tabindex="0"><span>Hidden text<\/span>/);
  assert.match(code, /width="1280" height="960"[^>]*src="\/blog\/sample.webp"/);
});

test('search excerpts keep visible widget labels and skip fenced examples', async () => {
  const source = readFileSync(new URL('../src/lib/posts.ts', import.meta.url), 'utf8')
    .replace(/^import .*astro:content.*$/m, '');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  const { toPlainText } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
  const body = [
    ':::note[提示]{type=tip}', '试试 :kbd[Enter] 继续', ':::',
    '````markdown', '```mermaid', 'flowchart TD', '```', '````',
    '~~~json', '{}', '~~~', '::link[旅行]{href="/posts/island/"}',
  ].join('\r\n');
  assert.equal(toPlainText(body), '提示 试试 Enter 继续 旅行');
});

test('widget fences preserve indentation, aliases and literal source', async () => {
  const renderer = await widgetRenderer();
  const source = [
    '```mermaid', '---', 'config:', '  layout: elk', '---', 'flowchart TD', '  A --> B', '```',
    '', '```chartjs', '{"title":"<b>literal</b>"}', '```',
    '', '```score', 'X:1', 'K:C', 'CDE', '```',
  ];
  const { code } = await renderer.render(source.join('\n'));
  assert.match(code, /config:\n  layout: elk\n---\nflowchart TD\n  A/);
  assert.deepEqual([...code.matchAll(/data-aw-render="(\w+)"/g)].map((match) => match[1]), ['mermaid', 'chart', 'abc']);
  assert.doesNotMatch(code, /<b>literal/);
  const plain = await renderer.render('```markdown\n:::note[Just code]\n:::\n```');
  assert.doesNotMatch(plain.code, /aw-note|data-aw-render/);
});

test('article widget aliases render in Markdown without a browser', async () => {
  const renderer = await widgetRenderer({ base: '/blog/' });
  for (const [names, className] of [
    ['note tip info warning danger subnote', 'aw-note'],
    ['fold hideblock hidetoggle spoiler-block', 'aw-fold'],
    ['gallery gallery-group videos timeline timenode series friends card typeit', null],
  ]) {
    for (const name of names.split(' ')) {
      const { code } = await renderer.render(`:::${name}[Title]\n\n**Text**\n\n:::`);
      assert.ok(code.includes(`class="${className ?? 'aw-' + name}"`), name);
      assert.match(code, /<strong>Text<\/strong>/);
    }
  }
  for (const name of ['inline-img', 'inlineimg', 'inline_img']) {
    const { code } = await renderer.render(`Image :${name}[icon]{src="/favicon.svg"}`);
    assert.match(code, /src="\/blog\/favicon.svg"/, name);
    assert.match(code, /data-no-lightbox/);
  }
  for (const name of ['github', 'gitlab', 'gitea', 'gitee', 'repo']) {
    const { code } = await renderer.render(`::${name}[Project]{repo="org/project"}`);
    assert.match(code, /aw-repo/);
    assert.match(code, /\/org\/project"/);
  }
});

test('Mermaid and explicit ELK layouts are embedded before the browser loads', async () => {
  const renderer = await widgetRenderer();
  for (const layout of ['', '---\nconfig:\n  layout: elk\n---\n']) {
    const { code } = await renderer.render('```mermaid 路线\n' + layout + 'flowchart LR\n A[写作] --> B[发布]\n```');
    assert.match(code, /<img class="aw-diagram" alt="路线" width="\d+" height="\d+"/);
    assert.doesNotMatch(code, /data-aw-run|data-aw-diagram/);
    const svg = Buffer.from(code.match(/data:image\/svg\+xml;base64,([^"]+)/)[1], 'base64').toString();
    assert.match(svg, /<svg\b/);
    assert.match(svg, /写作/);
    assert.match(svg, /发布/);
  }
});

test('a broken diagram retains its source without blocking the article', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const { code } = await (await widgetRenderer()).render('```mermaid\nnot-a-diagram\n```\n\nAfter');
  assert.match(code, /aw-error/);
  assert.match(code, /<code>not-a-diagram/);
  assert.match(code, /<p>After/);
  assert.ok(warn.mock.callCount());
});

test('Markdown task checkboxes expose their text as an accessible name', async () => {
  const { code } = await (await widgetRenderer()).render('- [x] **检查**标题\n- [ ] 预览');
  assert.match(code, /<input[^>]*aria-label="检查标题"/);
  assert.match(code, /<input[^>]*aria-label="预览"/);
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

test('build rejects duplicate normalized routes, malformed headers and invalid paths', () => {
  const problems = postRouteErrors([
    { entry: 'first.md', id: 'café' },
    { entry: 'second.mdx', id: 'cafe\u0301' },
    { entry: 'bad.md', id: 'a/../b' },
    { entry: 'header.md', error: '缺少 Front Matter' },
    { entry: 'ok.md', id: '分类/文章' },
  ]);
  assert.equal(problems.length, 3);
  assert.match(problems[0], /second.mdx.*first.md/);
  assert.match(problems[1], /无效/);
  assert.match(problems[2], /Front Matter/);
});

test('failed generation preserves dist and successful replacement excludes obsolete pages', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'echo-output-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const dist = join(dir, 'dist');
  mkdirSync(dist);
  writeFileSync(join(dist, 'index.html'), 'previous');
  writeFileSync(join(dist, 'index 2.html'), 'stale');
  await assert.rejects(stagedBuild(dir, async next => {
    mkdirSync(next);
    writeFileSync(join(next, 'index.html'), 'incomplete');
    throw Error('broken link');
  }), /broken link/);
  assert.equal(readFileSync(join(dist, 'index.html'), 'utf8'), 'previous');
  await stagedBuild(dir, async next => {
    mkdirSync(next);
    writeFileSync(join(next, 'index.html'), 'published');
  });
  assert.deepEqual(readdirSync(dist), ['index.html']);
  assert.equal(readFileSync(join(dist, 'index.html'), 'utf8'), 'published');
  assert.deepEqual(readdirSync(join(dir, 'output')), []);
});

test('disabled links include filtered listings and taxonomy detail pages but preserve articles', async () => {
  const { visibleLink, linkPath } = await import('../src/lib/link-visibility.ts');
  const disabled = new Set(['/posts', '/tags', '/about', '/rss.xml', '/series', '/categories']);
  for (const href of ['/posts/?category=life', '/about#contact', '/tags/Notes/', '/series/one', '/categories/1/?p=2', '/rss.xml?v=1']) {
    assert.equal(visibleLink(href, disabled), false, href);
  }
  for (const href of ['/posts/hello/', '/', '/tagset', '/timeline/', 'https://example.org/about/', 'mailto:author@example.org']) {
    assert.equal(visibleLink(href, disabled), true, href);
  }
  assert.equal(linkPath('/gallery/?album=new#one'), '/gallery');
});

test('site map follows the configured boolean even with comments, formatting or examples', async () => {
  const { sitemapEnabled } = await import('./config-source.mjs');
  const source = value => `
    // Example sitemap: { enable: false }
    const ignored = { sitemap: { enable: true } };
    export const seoConfig = { sitemap: { /* enable: true */ 'enable': ${value} } } as const;
  `;
  assert.equal(sitemapEnabled(source('true')), true);
  assert.equal(sitemapEnabled(source('false')), false);
  assert.throws(() => sitemapEnabled(source('custom()')), /seoConfig.sitemap.enable/);
});

test('custom article IDs cannot collide on case-insensitive filesystems', () => {
  const errors = postRouteErrors([{entry: 'a.md', id: 'Notes/Echo'}, {entry: 'b.md', id: 'notes/echo'}]);
  assert.match(errors[0], /b.md.*a.md/);
});

test('setup leaves overrides alone and a stale config write preserves an outside edit', async t => {
  const { replaceConfig } = await import('./config-source.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'echo-config-race-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  mkdirSync(join(dir, 'src'));
  const file = 'src/config.ts';
  const original = "export const authorConfig = {name: 'demo', ...overrides};";
  writeFileSync(join(dir, file), original);
  assert.notEqual(runScript('./setup.mjs', ['--name', 'changed'], dir).status, 0);
  const next = new Map([[file, 'export const authorConfig = {};']]);
  assert.throws(() => replaceConfig(dir, new Map([[file, 'earlier']]), next), /其他地方修改/);
  assert.equal(readFileSync(join(dir, file), 'utf8'), original);
  assert.deepEqual(readdirSync(join(dir, 'src')), ['config.ts']);
});

test('career ranges use months, preserve gaps and fall back for free-form or conflicting entries', () => {
  const now = new Date('2026-01-02T00:00:00Z');
  const phases = [
    { title: 'Work', period: '2022 – 至今' },
    { title: 'School', period: '2018-01 - 2022-01' },
    { title: 'Summer', period: '2020.07 – 2021.01', track: 'above' },
    { title: 'Photo', period: '2019.06', track: 'below' },
  ];
  const chart = careerLayout(phases, now);
  assert.deepEqual(chart.ticks.map(tick => tick.x), [0, 50, 100]);
  assert.equal(chart.phases[0].joinsNext, true);
  assert.equal(chart.above[0].width, 6.25);
  assert.equal(chart.below[0].width, 0);
  assert.equal(phases[0].title, 'Work');
  assert.equal(careerLayout([]), undefined);
  for (const period of ['去年夏天', '2021.13', '2025 – 2022', '2019 – 2021']) {
    assert.equal(careerLayout([...phases, { period, title: 'Other' }], now), undefined);
  }
});

test('ordinary colons do not load widgets or disappear from nested Markdown', async () => {
  const renderer = await widgetRenderer({ base: '/blog/' });
  const plain = await renderer.render('05:10:30 key:value :D');
  assert.equal(plain.code.trim(), '<p>05:10:30 key:value :D</p>');
  assert.ok(!plain.metadata.frontmatter.themeHasWidgets);
  const { code } = await renderer.render([
    '::::fold[Schedule 05:10]',
    ':::chatbox{title="Travel"}',
    '::chat[At **06:15**]{name="A"}',
    '::chat[At :kbd[07:40]]{me}',
    ':::',
    '::::',
    '', '::note[Keep the body]{title="Notice"}',
    '', '::p[Centered]{align=center}',
    '', 'Open :btn{title="More" url="/about/"}',
    '', '::link{title="Notes" url="/posts/" desc="Visit"}',
    '', '`::chat[Example]{me}`',
  ].join('\n'));
  assert.match(code, /<summary>Schedule 05:10<\/summary>/);
  assert.match(code, /<small>A<\/small>.*<strong>06:15<\/strong>/);
  assert.match(code, /data-me=.*<kbd class="aw-keyboard">07:40<\/kbd>/);
  assert.match(code, /Notice.*Keep the body/);
  assert.match(code, /<div class="aw-text"[^>]*data-align="center"[^>]*>Centered/);
  assert.match(code, /href="\/blog\/about\/".*More/);
  assert.match(code, /href="\/blog\/posts\/".*Notes.*Visit/);
  assert.match(code, /<code>::chat\[Example\]\{me\}<\/code>/);
});

test('media renders an accessible original link, safe embedded players and native controls without scripts', async () => {
  const renderer = await widgetRenderer({ base: '/blog/' });
  const { code } = await renderer.render([
    '::audio[Record]{src="/record.wav"}',
    '::video[Movie]{src="/watch.webm" poster="/image.webp"}',
    '::bvideo[Talk]{id="BV14m421u7RQ"}',
    '::bilibili[Invalid]{id="not-a-video"}',
  ].join('\n\n'));
  assert.match(code, /<audio src="\/blog\/record.wav" controls preload="metadata"/);
  assert.match(code, /<video src="\/blog\/watch.webm" controls preload="none"[^>]*poster="\/blog\/image.webp"/);
  assert.match(code, /<div class="aw-audio-controls" hidden/);
  assert.match(code, /aria-label="打开媒体文件"[^>]*><svg/);
  assert.match(code, /<iframe[^>]*autoplay=0[^>]*loading="lazy"/);
  assert.equal(code.match(/<iframe/g)?.length, 1);
  assert.match(code, /视频编号无效/);
});

test('career preview uses the published colors, month input and journal fallback', () => {
  const stages = [
    { period: '2018.09 – 2022.07', title: '学习', color: '#059669' },
    { period: '2022-07 – 至今', title: '工作', color: 'invalid' },
    { period: '2021.03', title: '实习', track: 'above' },
  ];
  const chart = careerLayout(stages, new Date('2026-12-01'));
  assert.deepEqual(chart.phases.map(entry => entry.color), ['#059669', '#ef463c']);
  assert.equal(chart.above.length, 1);
  let hint;
  const overlap = [...stages, { period: '2021 – 2022', title: '写作' }];
  assert.equal(careerLayout(overlap, new Date('2026-12-01'), reason => { hint = reason; }), undefined);
  assert.match(hint, /学习.*写作.*重叠/);
});

test('calendar validation rejects rollovers and duplicate tags collapse before counting', async () => {
  const { validContentDate, uniqueTags } = await import('../src/lib/content-fields.mjs');
  const { dateErrors } = await import('./content-ids.mjs');
  for (const date of ['2024-02-29', '2025-09-10 21:00:05', '2026-01-01T00:00:00+08:00']) assert.ok(validContentDate(date));
  for (const date of ['2026-02-30', '2025-02-29T10:00:00Z', '2024-04-31', '', null, 0]) assert.ok(!validContentDate(date));
  assert.equal(dateErrors([{ entry: 'x.md', data: { published: '2025-01-01', lastmod: '2025-02-29' } }]).length, 1);
  assert.equal(dateErrors([{ entry: 'x.md', data: { published: '2024-02-29' } }], true).length, 1);
  assert.deepEqual(uniqueTags(['旅行', ' 旅行 ', '', '山']), ['旅行', '山']);
});

test('search preflight skips disabled search and validates provider and required Algolia values', async () => {
  const { searchSettings, searchProblem } = await import('../src/lib/search-settings.mjs');
  const check = (provider, enable = true, algolia = {}) => searchProblem(searchSettings({ provider, enable, algolia }));
  for (const provider of ['local', 'pagefind']) assert.equal(check(provider), undefined);
  assert.equal(check('wrong', false), undefined);
  assert.match(check('wrong'), /未知/);
  assert.match(check('algolia'), /PUBLIC_ALGOLIA_SEARCH_KEY/);
  assert.equal(check('algolia', true, { appId: 'a', searchKey: 'b', indexName: 'c' }), undefined);
});

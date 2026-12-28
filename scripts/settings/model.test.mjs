import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publicPictures } from './images.mjs';
import { editor } from './model.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'echo-settings-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const name of ['src/config.ts', 'src/data']) {
    cpSync(new URL('../../' + name, import.meta.url), join(root, name), { recursive: true });
  }
  writeFileSync(join(root, 'src/data/guestbook.ts'), 'export const guestbookConfig = { enable: false };');
  // Stable fixtures keep the tests independent of an author's own site settings.
  writeFileSync(
    join(root, 'src/config.ts'),
    `
    export const siteConfig = { title: env('PUBLIC_BLOG_TITLE', 'Blog'), since: '2025-10-10' };
    export const authorConfig = { name: 'Author', avatar: '', techStack: [] };
    export const searchConfig = { timeoutSeconds: 12 };
  `,
  );
  writeFileSync(
    join(root, 'src/data/article.ts'),
    'export const articleConfig = { sidebar: { featured: [] as string[], recentLimit: 4 } };',
  );
  writeFileSync(
    join(root, 'src/data/posts.ts'),
    "export const postsConfig = { defaultView: 'grid' as 'grid' | 'list' };",
  );
  writeFileSync(
    join(root, 'src/data/home.ts'),
    'export const homeConfig = { tiles: { profile: true, tags: true }, postsPerPage: 12 };',
  );
  writeFileSync(
    join(root, 'src/data/gallery.ts'),
    "export const galleryConfig = { layout: 'wall' as 'wall' | 'albums' };",
  );
  writeFileSync(join(root, 'src/data/about.ts'), 'export const aboutConfig = { experiences: [] };');
  mkdirSync(join(root, 'src/content/posts'), { recursive: true });
  for (const [id, flag] of [
    ['one', ''],
    ['two', 'hidden: true'],
    ['three', 'draft: true'],
    ['four', 'external: https://example.org'],
  ]) {
    writeFileSync(
      join(root, 'src/content/posts', id + '.md'),
      '---\ntitle: Test\n' + flag + '\n---\nDO_NOT_RETURN',
    );
  }
  const read = (name) => readFileSync(join(root, name), 'utf8');
  return { root, read, app: editor(root, true) };
}

test('panel edits individual literals, preserves environment and annotations, restores original bytes', (t) => {
  const { app, read } = fixture(t);
  const initial = app.read();
  assert.deepEqual(initial.posts, [{ id: 'one', title: 'Test' }]);
  assert.equal(initial.titleOverride, true);
  assert(!JSON.stringify(initial).includes('DO_NOT_RETURN'));
  const before = new Map(initial.fields.map((f) => [f.file, read(f.file)]));
  const title = '小站 "笔记" \\ \n 记录';
  const updated = app.update({
    revision: initial.revision,
    changes: {
      'siteConfig.title': title,
      'homeConfig.tiles.profile': false,
      'articleConfig.sidebar.featured': ['one'],
      'postsConfig.defaultView': 'list',
      'homeConfig.postsPerPage': 7,
    },
  });
  assert(read('src/config.ts').includes(`env('PUBLIC_BLOG_TITLE', ${JSON.stringify(title)})`));
  assert(read('src/data/article.ts').includes('["one"] as string[]'));
  assert(read('src/data/posts.ts').includes('"list" as') || read('src/data/posts.ts').includes("'list' as"));
  assert.equal(updated.fields.find((f) => f.id === 'homeConfig.postsPerPage').value, 7);
  assert.equal(updated.canUndo, true);
  const restored = app.update({ revision: updated.revision, restore: true });
  assert.equal(restored.revision, initial.revision);
  assert.equal(restored.canUndo, false);
  for (const [file, bytes] of before) assert.equal(read(file), bytes);
});

test('panel rejects invalid input across files and stale saves or undo', (t) => {
  const { app, read, root } = fixture(t);
  const { revision } = app.read();
  for (const [key, value] of [
    ['themeConfig.motion', 'off'],
    ['homeConfig.postsPerPage', 0],
    ['searchConfig.timeoutSeconds', 61],
    ['articleConfig.sidebar.featured', ['two']],
    ['siteConfig.since', '2026-02-31'],
    ['authorConfig.avatar', '/missing.png'],
    ['galleryConfig.layout', 'unknown'],
    ['homeConfig.tiles.tags', 'false'],
    ['authorConfig.techStack', ['A', 'A']],
  ]) {
    assert.throws(() => app.update({ revision, changes: { 'authorConfig.name': '未保存', [key]: value } }));
    assert.equal(app.read().revision, revision);
  }
  const saved = app.update({ revision, changes: { 'authorConfig.name': '保存测试' } });
  assert.throws(() => app.update({ revision, changes: { 'authorConfig.name': '过期' } }), /配置已变化/);
  const manual = read('src/config.ts') + '\n// 本地修改\n';
  writeFileSync(join(root, 'src/config.ts'), manual);
  assert.throws(() => app.update({ revision: saved.revision, restore: true }), /配置已变化/);
  assert.equal(read('src/config.ts'), manual);
});

test('custom expressions and commented lists are read-only', (t) => {
  const { app, read, root } = fixture(t);
  writeFileSync(
    join(root, 'src/data/article.ts'),
    read('src/data/article.ts')
      .replace(/featured: \[.*?\] as string\[\]/, 'featured: [/* 计划阅读 */ "one"] as string[]')
      .replace(/recentLimit: \d+/, 'recentLimit: 1 + 3'),
  );
  const state = app.read();
  for (const id of ['articleConfig.sidebar.featured', 'articleConfig.sidebar.recentLimit']) {
    assert.equal(state.fields.find((f) => f.id === id).value, undefined);
    assert.throws(() => app.update({ revision: state.revision, changes: { [id]: [] } }), /不支持/);
  }
});

test('image choices are limited to public raster files and preserve encoded filenames', async (t) => {
  const { root, app } = fixture(t);
  mkdirSync(join(root, 'public'));
  for (const name of ['头像 1.png', '.private.png', 'note.txt'])
    writeFileSync(join(root, 'public', name), 'placeholder');
  const pictures = publicPictures(root);
  const url = '/' + encodeURIComponent('头像 1.png');
  assert.deepEqual(pictures.paths, [url]);
  await assert.rejects(pictures.preview('/../src/config.ts'), /图片不存在/);
  const { revision } = app.read();
  assert.throws(() => app.update({ revision, changes: { 'authorConfig.avatar': '/../src/config.ts' } }), /找不到/);
  assert.equal(
    app
      .update({ revision, changes: { 'authorConfig.avatar': url } })
      .fields.find((f) => f.id === 'authorConfig.avatar').value,
    url,
  );
});

test('navigation, theme defaults and social links round-trip with annotations and overrides', (t) => {
  const { app, read, root } = fixture(t);
  const config = `
    export type IconKey = 'home' | 'layers' | 'mail';
    export const navConfig = { menu: [{label:'首页',href:'/',icon:'home'}] as NavItem[] };
    export const authorConfig = {social: [] as SocialLink[]};
    export const themeConfig = {
      accentHue: 32, font: { proseSize: 1.0625 }, motion: 'on',
      defaultTheme: (['dark','light','system'] as const).find(x => x === env('PUBLIC_BLOG_THEME')) ?? 'dark'
    };
  `;
  writeFileSync(join(root, 'src/config.ts'), config);
  const { revision } = app.read();
  const changes = {
    'navConfig.menu': [
      { label: '文章', icon: 'layers', children: [{ label: '主页', href: '/' }] },
      { label: '外链', icon: 'home', href: 'https://example.org', enable: false },
    ],
    'authorConfig.social': [{ name: '邮件', icon: 'mail', href: 'mailto:hello@example.org', rail: true }],
    'themeConfig.defaultTheme': 'system',
    'themeConfig.accentHue': 146,
    'themeConfig.font.proseSize': 1.125,
  };
  const result = app.update({ revision, changes });
  for (const [id, value] of Object.entries(changes))
    assert.deepEqual(result.fields.find((f) => f.id === id).value, value);
  assert.match(read('src/config.ts'), /env\('PUBLIC_BLOG_THEME'\)\) \?\? "system"/);
  assert.match(read('src/config.ts'), /as NavItem\[\]/);
  assert.match(read('src/config.ts'), /motion: 'on'/);
  app.update({ revision: result.revision, restore: true });
  assert.equal(read('src/config.ts'), config);
});

test('invalid URLs, nested groups, duplicate labels and out-of-range settings never overwrite files', (t) => {
  const { app, root, read } = fixture(t);
  const config = `
    type IconKey = 'home' | 'link';
    export const navConfig = {menu: []};
    export const authorConfig = {social: []};
    export const announcementConfig = {link:''};
    export const themeConfig = {accentHue: 32, font:{proseSize:1}};
  `;
  writeFileSync(join(root, 'src/config.ts'), config);
  const { revision } = app.read();
  const home = { label: '首页', href: '/', icon: 'home' };
  for (const [key, val] of [
    ['navConfig.menu', [home, home]],
    ['navConfig.menu', [{ ...home, children: [] }]],
    ['navConfig.menu', [{ ...home, children: [{ ...home, children: [home] }] }]],
    ['navConfig.menu', [{ ...home, icon: 'not-an-icon' }]],
    ['navConfig.menu', [{ ...home, href: '//example.org' }]],
    ['authorConfig.social', [{ name: 'X', href: 'javascript:alert(1)' }]],
    ['announcementConfig.link', '/\\example.org'],
    ['themeConfig.accentHue', 361],
    ['themeConfig.font.proseSize', 0],
  ]) {
    assert.throws(() => app.update({ revision, changes: { [key]: val } }));
    assert.equal(read('src/config.ts'), config);
  }
});

test('file diagnostics include invalid literals and skip custom expressions', (t) => {
  const { app, root, read } = fixture(t);
  const file = 'src/data/home.ts';
  const text = read(file).replace('postsPerPage: 12', 'postsPerPage: -2, tagsLimit: 1 + 1');
  writeFileSync(join(root, file), text);
  writeFileSync(join(root, 'src/data/gallery.ts'), "export const galleryConfig = { layout: 'unknown' };");
  const { issues, revision } = app.read();
  assert.deepEqual(
    issues.map((i) => i.id),
    ['homeConfig.postsPerPage', 'galleryConfig.layout'],
  );
  assert.equal(read(file), text);
  const fixed = app.update({
    revision,
    changes: { 'homeConfig.postsPerPage': 8, 'galleryConfig.layout': 'albums' },
  });
  assert.deepEqual(fixed.issues, []);
  assert.match(read(file), /tagsLimit: 1 \+ 1/);
});

test('a failed multi-field save reports every invalid field and preserves undo', (t) => {
  const { app } = fixture(t);
  const initial = app.read();
  const saved = app.update({ revision: initial.revision, changes: { 'authorConfig.name': '新昵称' } });
  const changes = {
    'authorConfig.name': '不会保存',
    'authorConfig.avatar': '/missing.webp',
    'homeConfig.postsPerPage': 0,
    'siteConfig.since': '2026-02-29',
  };
  assert.throws(
    () => app.update({ revision: saved.revision, changes }),
    (error) => {
      assert.deepEqual(
        error.issues.map((i) => i.id),
        Object.keys(changes).slice(1),
      );
      return true;
    },
  );
  assert.equal(app.read().revision, saved.revision);
  assert.equal(app.update({ revision: saved.revision, restore: true }).revision, initial.revision);
});

test('a later spread or computed key can override a setting and makes it read-only', (t) => {
  const { app, root } = fixture(t);
  for (const override of ['...localSettings', '[key]: 1']) {
    writeFileSync(
      join(root, 'src/data/home.ts'),
      'export const homeConfig = { postsPerPage: 12, ' + override + ' };',
    );
    const { fields, revision } = app.read();
    assert.equal(fields.find((f) => f.id === 'homeConfig.postsPerPage').value, undefined);
    assert.throws(() => app.update({ revision, changes: { 'homeConfig.postsPerPage': 8 } }), /不支持/);
  }
});

test('each editable key has one owner and valid, transitive visibility rules', (t) => {
  const fields = fixture(t).app.read().fields;
  const lookup = new Map(fields.map((f) => [f.id, f]));
  assert.equal(lookup.size, fields.length);
  for (const field of fields) {
    assert(field.card && field.section, field.id);
    for (const id of field.requires ?? []) {
      assert(lookup.has(id) && id !== field.id, field.id);
    }
  }
  assert.deepEqual(lookup.get('homeConfig.filterMax').requires, ['postsConfig.enable', 'homeConfig.filterBar']);
  assert.deepEqual(lookup.get('homeConfig.moments.limit').requires, [
    'momentsConfig.enable',
    'homeConfig.moments.enable',
  ]);
  assert.deepEqual(lookup.get('searchConfig.moments').requires, ['momentsConfig.enable', 'searchConfig.enable']);
  assert.deepEqual(lookup.get('navConfig.tools.search').requires, ['searchConfig.enable']);
  assert.equal(lookup.get('homeConfig.tiles.tags').requires, undefined);
  assert.equal(lookup.get('searchConfig.hotkey').requires.includes('navConfig.tools.search'), false);
});

test('homepage, directory, article and error page limits remain independent and undo together', (t) => {
  const { root, app, read } = fixture(t);
  const files = {
    'src/data/home.ts': 'export const homeConfig = { tiles: { tags: true }, tagsLimit: 4 };',
    'src/data/tags.ts': 'export const tagsConfig = { enable: true, limit: 15 };',
    'src/data/404.ts': "export const errorPageConfig = { recentTitle: '原有推荐', recentLimit: 3 };",
    'src/data/article.ts':
      "export const articleConfig = { focusMode: true, sidebar: { recentTitle: '文章侧栏', recentLimit: 4 } };",
    'src/data/archive.ts': 'export const archiveConfig = { enable: true, stats: true };',
    'src/data/about.ts': "export const aboutConfig = { enable: true, intro: '旧介绍' };",
    'src/config.ts':
      "export const authorConfig = { bio: '作者简介' }; export const searchConfig = { indexChars: 8000 };",
  };
  for (const [file, text] of Object.entries(files)) writeFileSync(join(root, file), text);
  const { revision } = app.read();
  const result = app.update({
    revision,
    changes: {
      'tagsConfig.enable': false,
      'tagsConfig.limit': 0,
      'errorPageConfig.recentTitle': '新推荐',
      'articleConfig.focusMode': false,
      'archiveConfig.stats': false,
      'aboutConfig.intro': '',
      'searchConfig.indexChars': 0,
    },
  });
  const values = Object.fromEntries(result.fields.map((f) => [f.id, f.value]));
  assert.equal(values['homeConfig.tagsLimit'], 4);
  assert.equal(values['tagsConfig.limit'], 0);
  assert.equal(values['articleConfig.sidebar.recentTitle'], '文章侧栏');
  assert.equal(values['errorPageConfig.recentTitle'], '新推荐');
  assert.equal(values['authorConfig.bio'], '作者简介');
  assert.equal(values['aboutConfig.intro'], '');
  assert.equal(values['searchConfig.indexChars'], 0);
  assert.equal(values['articleConfig.focusMode'], false);
  assert.equal(values['archiveConfig.stats'], false);
  app.update({ revision: result.revision, restore: true });
  for (const [file, text] of Object.entries(files)) assert.equal(read(file), text);
});

test('about entries preserve order, reject invalid paths and protect custom expressions', (t) => {
  const { app, root, read } = fixture(t);
  const file = 'src/data/about.ts';
  writeFileSync(join(root, file), "export const aboutConfig = { experiences: [], story: `旧正文` };");
  const id = 'aboutConfig.experiences';
  const revision = app.read().revision;
  const item = { title: '散步', period: '2026', detail: '清晨', href: '/posts/walk/' };
  const save = (entries) => app.update({ revision, changes: { [id]: entries, 'aboutConfig.story': '## 近况\n\n新的文字' } });
  assert.throws(() => save([{ ...item, href: 'javascript:alert(1)' }]), /网址/);
  assert.throws(() => save([{ ...item, period: '' }]), /时间/);
  assert.throws(() => save([{ ...item, track: 'side' }]), /时间轴位置/);
  assert.throws(() => save([{ ...item, color: 'blue' }]), /颜色/);
  const entries = [item, { title: '散步', period: '2025', track: 'above', color: '#5d63ff' }];
  assert.deepEqual(save(entries).fields.find(f => f.id === id).value, entries);
  assert.match(read(file), /近况/);
  writeFileSync(join(root, file), 'export const aboutConfig = { experiences: [...notes] };');
  assert.equal(app.read().fields.find(f => f.id === id).value, undefined);
});

test('settings refresh environment overrides from the chosen site without returning their values', (t) => {
  const { root } = fixture(t);
  const app = editor(root);
  const key = 'PUBLIC_BLOG_TITLE';
  const old = process.env[key];
  t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
  delete process.env[key];
  assert.equal(app.read().titleOverride, false);
  writeFileSync(join(root, '.env.development'), key + '=SITE_MARKERXYZ');
  const state = app.read();
  assert.deepEqual(state.overrides['siteConfig.title'].modes, ['开发']);
  assert.ok(!JSON.stringify(state).includes('SITE_MARKERXYZ'));
  writeFileSync(join(root, '.env.production'), key + '=SECOND');
  assert.deepEqual(app.read().overrides['siteConfig.title'].modes, ['开发', '生产']);
  writeFileSync(join(root, '.env.development'), '');
  writeFileSync(join(root, '.env.production'), '');
  assert.equal(app.read().titleOverride, false);
});

test('panel preserves raw Markdown, detects unavailable links and validates deployment defaults', (t) => {
  const { root, app, read } = fixture(t);
  writeFileSync(join(root, 'src/data/about.ts'), 'export const aboutConfig = { story: String.raw`Hello \\alpha` };');
  writeFileSync(join(root, 'src/config.ts'), `
    export const siteConfig = { publicUrl: '' };
    export const commentDefaults = { provider: 'none', envId: '', region: '' };
    export const announcementConfig = { link: '/nothing/' };
  `);
  const state = app.read();
  assert.ok(state.issues.some(i => i.id === 'announcementConfig.link'));
  assert.equal(state.fields.find(f => f.id === 'aboutConfig.story').value, 'Hello \\alpha');
  for (const changes of [{ 'siteConfig.publicUrl': 'localhost' }, { 'commentDefaults.envId': 'invalid address' }])
    assert.throws(() => app.update({ revision: state.revision, changes }));
  const saved = app.update({ revision: state.revision, changes: {
    'announcementConfig.link': '/about/', 'commentDefaults.provider': 'twikoo',
    'commentDefaults.envId': 'https://comment.example.com', 'aboutConfig.story': 'Hello\n\\beta',
    'siteConfig.publicUrl': 'https://theme-check.github.io/echo/',
  } });
  assert.equal(saved.fields.find(f => f.id === 'aboutConfig.story').value, 'Hello\n\\beta');
  app.update({ revision: saved.revision, restore: true });
  assert.match(read('src/data/about.ts'), /String.raw/);
});

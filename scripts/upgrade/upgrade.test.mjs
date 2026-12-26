import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createManifest, json, manifestName, read } from './manifest.mjs';
import { plan } from './plan.mjs';
import { apply, rollback } from './transaction.mjs';

const config = 'src/config.ts';
const layout = 'src/layouts/Base.astro';
const post = 'src/content/posts/我的笔记.md';
const added = 'src/pages/new.astro';
const removed = 'src/lib/old.ts';
const custom = 'src/styles/custom.css';
const backup = 'output/theme-upgrade/last.json';

function put(root, file, value) {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), value);
}
function release(root) {
  put(root, manifestName, json(createManifest(root)));
}
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'echo upgrade-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, 'my blog'),
    source = join(dir, 'new');
  const pkg = {
    name: 'echo-theme',
    version: '0.1.0',
    dependencies: { astro: '7' },
    scripts: { build: 'old' },
  };
  for (const file of [
    'src/content.config.ts',
    'src/env.d.ts',
    'astro.config.mjs',
    'scripts/build.mjs',
    layout,
    removed,
    'src/lib/motion.ts',
  ])
    put(root, file, 'first\n');
  put(root, 'package.json', json(pkg));
  put(
    root,
    'package-lock.json',
    json({ version: pkg.version, packages: { '': { version: pkg.version } } }),
  );
  release(root);
  cpSync(root, source, { recursive: true });
  put(
    source,
    'package.json',
    json({
      ...pkg,
      version: '0.2.0',
      scripts: { build: 'new', 'theme:upgrade': 'node scripts/upgrade.mjs' },
    }),
  );
  put(source, 'package-lock.json', json({ version: '0.2.0', packages: { '': { version: '0.2.0' } } }));
  put(source, layout, 'new');
  put(source, added, 'new');
  unlinkSync(join(source, removed));
  const protectedFiles = [
    config,
    post,
    custom,
    'src/data/home.ts',
    'src/content/moments/note.md',
    'assets/gallery-originals/p.webp',
    'public/avatar.png',
    '.env.local',
    '.github/workflows/deploy.yml',
  ];
  for (const path of protectedFiles) {
    put(root, path, '我的资料\r\n' + path);
    put(source, path, 'demo');
  }
  put(source, 'src/content/posts/example.md', 'demo only');
  release(source);
  return { root, source, protectedFiles };
}

test('read-only preview, apply, repeat and undo preserve user data, custom scripts and deleted demos', (t) => {
  const { root, source, protectedFiles } = fixture(t);
  put(root, layout, 'first\r\n');
  put(root, 'src/lib/motion.ts', 'custom');
  const pkg = JSON.parse(read(root, 'package.json'));
  pkg.name = 'my-blog';
  pkg.scripts.own = 'site';
  put(root, 'package.json', json(pkg));
  put(root, 'package-lock.json', '{"name":"my-blog"}');
  const before = read(root, manifestName);
  const preview = plan(root, source);
  assert(!existsSync(join(root, 'output')));
  assert.equal(read(root, layout).toString(), 'first\r\n');
  assert(preview.kept.includes('src/lib/motion.ts'));
  apply(root, preview);
  assert.equal(read(root, removed), null);
  assert.equal(read(root, added).toString(), 'new');
  assert.equal(read(root, 'src/lib/motion.ts').toString(), 'custom');
  assert.equal(read(root, 'src/content/posts/example.md'), null);
  assert.equal(JSON.parse(read(root, 'package.json')).scripts.own, 'site');
  assert.equal(JSON.parse(read(root, 'package.json')).scripts.build, 'new');
  assert.equal(JSON.parse(read(root, 'package-lock.json')).name, 'my-blog');
  for (const path of protectedFiles) assert.equal(read(root, path).toString(), '我的资料\r\n' + path);
  assert(!JSON.parse(read(root, backup)).files.some((f) => protectedFiles.includes(f.file)));
  assert.equal(plan(root, source).changes.length, 0);
  put(root, post, 'published later');
  rollback(root);
  assert.equal(read(root, post).toString(), 'published later');
  assert.deepEqual(read(root, manifestName), before);
  assert.deepEqual(read(root, 'package.json'), json(pkg));
  assert.equal(read(root, removed).toString(), 'first\n');
  assert.equal(read(root, layout).toString(), 'first\r\n');
  assert.equal(read(root, added), null);
  assert.throws(() => rollback(root), /找不到/);
});

test('conflicts in edited, missing, added and removed files or npm commands stop the whole update', (t) => {
  const { root, source } = fixture(t);
  put(root, layout, 'local');
  put(root, added, 'local');
  put(root, removed, 'local');
  const pkg = JSON.parse(read(root, 'package.json'));
  pkg.scripts.build = 'mine';
  put(root, 'package.json', json(pkg));
  const preview = plan(root, source);
  assert.deepEqual(
    new Set(preview.conflicts),
    new Set([layout, added, removed, 'package.json → scripts.build']),
  );
  assert.throws(() => apply(root, preview), /冲突/);
  assert(!existsSync(join(root, 'output')));
  unlinkSync(join(root, layout));
  assert(plan(root, source).conflicts.includes(layout));
});

test('reject broken packages, dangerous paths, missing baselines and downgrades', (t) => {
  const { root, source } = fixture(t);
  const original = JSON.parse(read(source, manifestName));
  for (const file of [
    config,
    post,
    custom,
    'src/styles/Custom.css',
    'src/lib/../../src/config.ts',
    'src/lib/..\\config.ts',
    '/tmp/x.ts',
  ]) {
    put(
      source,
      manifestName,
      json({ ...original, files: { ...original.files, [file]: original.files[layout] } }),
    );
    assert.throws(() => plan(root, source), /路径/);
  }
  put(source, manifestName, json({ ...original, version: '0.3.0' }));
  assert.throws(() => plan(root, source), /清单校验/);
  put(source, manifestName, json(original));
  put(source, layout, 'corrupted');
  assert.throws(() => plan(root, source), /摘要/);
  assert.throws(() => plan(source, root), /降级/);
  unlinkSync(join(root, manifestName));
  assert.throws(() => plan(root, source), /基线/);
});

test('reject symlinked parent directories including the backup path', (t) => {
  const { root, source } = fixture(t);
  const preview = plan(root, source);
  symlinkSync(source, join(root, 'output'), 'junction');
  assert.throws(() => apply(root, preview), /符号链接/);
  symlinkSync(join(source, 'src/pages'), join(root, 'src/pages'), 'junction');
  assert.throws(() => plan(root, source), /符号链接/);
});

test('detect concurrent edits before writing and before rollback', (t) => {
  const { root, source } = fixture(t);
  const preview = plan(root, source);
  put(root, layout, 'concurrent');
  assert.throws(() => apply(root, preview), /其他地方/);
  assert(read(root, removed));
  put(root, layout, 'first\n');
  apply(root, preview);
  put(root, added, 'further work');
  assert.throws(() => rollback(root), /升级后/);
  assert.equal(read(root, removed), null);
  assert.equal(read(root, added).toString(), 'further work');
  assert.equal(read(root, layout).toString(), 'new');
});

test('recover a pending upgrade with some files already restored, reject a corrupt backup', (t) => {
  const { root, source } = fixture(t);
  apply(root, plan(root, source));
  const pending = 'output/theme-upgrade/pending.json';
  renameSync(join(root, backup), join(root, pending));
  const journal = read(root, pending);
  const broken = JSON.parse(journal);
  broken.files[0].data = 'invalid';
  put(root, pending, json(broken));
  assert.throws(() => rollback(root), /校验/);
  put(root, pending, journal);
  put(root, layout, 'first\n');
  rollback(root);
  assert(read(root, removed));
  assert.equal(read(root, added), null);
  assert.equal(read(root, pending), null);
});

test('a failed replacement restores earlier files and leaves the baseline intact', (t) => {
  const { root, source } = fixture(t);
  const preview = plan(root, source);
  const before = read(root, manifestName);
  // Simulate an I/O error on a later write without host-specific permission changes.
  const item = preview.changes.at(-1);
  const bytes = item.after;
  let reads = 0;
  Object.defineProperty(item, 'after', {
    get() {
      if (++reads > 1) throw Error('write failure');
      return bytes;
    },
  });
  assert.throws(() => apply(root, preview), /已撤销/);
  assert.deepEqual(read(root, manifestName), before);
  assert.equal(read(root, layout).toString(), 'first\n');
  assert.equal(read(root, removed).toString(), 'first\n');
  assert.equal(read(root, added), null);
});

test('reject concurrent sessions, pending writes and a protected path at the write boundary', (t) => {
  const { root, source } = fixture(t);
  const preview = plan(root, source);
  const lock = 'output/theme-upgrade/operation.lock';
  const pending = 'output/theme-upgrade/pending.json';
  put(root, lock, '123');
  assert.throws(() => apply(root, preview), /已有升级任务/);
  unlinkSync(join(root, lock));
  put(root, pending, '{}');
  assert.throws(() => apply(root, preview), /未完成/);
  unlinkSync(join(root, pending));
  preview.changes.push({ file: config, before: read(root, config), after: Buffer.from('override') });
  assert.throws(() => apply(root, preview), /路径/);
  assert.equal(read(root, layout).toString(), 'first\n');
  assert.equal(read(root, config).toString(), '我的资料\r\n' + config);
});

test('local lockfile edits block dependency changes and do not block a version-only release', (t) => {
  const { root, source } = fixture(t);
  put(root, 'package-lock.json', '{"changed":true}');
  assert(plan(root, source).kept.includes('package-lock.json'));
  put(source, 'package-lock.json', '{"changed":false}');
  release(source);
  assert(plan(root, source).conflicts.includes('package-lock.json'));
});

test('pnpm upgrades and rollback preserve a single local lockfile', (t) => {
  const { root, source } = fixture(t);
  unlinkSync(join(root, 'package-lock.json'));
  put(root, 'pnpm-lock.yaml', 'lockfileVersion: "9.0"\n');
  const preview = plan(root, source);
  assert.deepEqual(preview.conflicts, []);
  apply(root, preview);
  assert.equal(read(root, 'package-lock.json'), null);
  rollback(root);
  assert.equal(read(root, 'package-lock.json'), null);
  assert.equal(read(root, 'pnpm-lock.yaml').toString(), 'lockfileVersion: "9.0"\n');
});

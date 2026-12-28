// Exercise the actual archives and the packaged CLI, without publishing anything.
import { createManifest, json, manifestName } from './upgrade/manifest.mjs';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const npm = process.env.npm_execpath;
const output = join(process.cwd(), 'output');
const run = (args, cwd = process.cwd()) =>
  execFileSync(process.execPath, [npm, ...args], { cwd, stdio: 'inherit' });
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
function contents(root, subdir = '') {
  const entries = [];
  for (const file of readdirSync(join(root, subdir), { withFileTypes: true })) {
    const rel = subdir + file.name;
    if (file.isDirectory()) entries.push(...contents(root, rel + '/'));
    else {
      assert(file.isFile(), rel);
      assert(
        !/(^|\/)(?:\.env(?!\.example$)|\.git\/|node_modules\/|dist\/|output\/|\.DS_Store|.*\.bak$)/.test(
          rel,
        ),
        rel,
      );
      entries.push(rel);
    }
  }
  return entries.sort();
}

const work = mkdtempSync(join(tmpdir(), 'echo-release-'));
try {
  rmSync(join(output, 'SHA256SUMS'), { force: true });
  for (const file of ['release-theme.mjs', 'pack-installer.mjs']) {
    execFileSync(process.execPath, [join('scripts', file)], { stdio: 'inherit' });
  }
  const { name, version } = JSON.parse(readFileSync('packages/create-astro-echo/package.json', 'utf8'));
  assert.equal(version, JSON.parse(readFileSync('package.json')).version);
  for (const file of ['README.md', 'packages/create-astro-echo/README.md'])
    assert.ok(readFileSync(file, 'utf8').includes('create-astro-echo.tgz?v=' + version + '"'), file);
  const archives = ['echo-theme.zip', name + '-' + version + '.tgz'];
  const [zip, tar] = archives.map((file) => join(output, file));
  if (process.platform === 'win32') execFileSync('tar', ['-xf', zip, '-C', work]);
  else execFileSync('unzip', ['-q', zip, '-d', work]);
  execFileSync('tar', ['-xzf', tar, '-C', work]);
  const packed = contents(join(work, 'package'));
  assert(
    packed.every(
      (name) =>
        name.startsWith('template/') ||
        ['LICENSE', 'package.json', 'README.md', 'cli.mjs'].includes(name),
    ),
  );
  const cli = join(work, 'package', 'cli.mjs');
  const site = join(work, 'new blog');
  const unpacked = join(work, 'echo-theme');
  execFileSync(process.execPath, [cli, site, '--no-install'], { stdio: 'inherit' });
  assert.notEqual(spawnSync(process.execPath, [cli, site, '--no-install']).status, 0);
  const empty = mkdtempSync(join(work, 'init-'));
  const init = (args, agent = 'npm/10') =>
    spawnSync(process.execPath, [cli, 'init', ...args, '--no-install'], {
      cwd: empty,
      env: { ...process.env, npm_config_user_agent: agent },
      encoding: 'utf8',
    });
  assert.notEqual(init(['--pm', 'other']).status, 0);
  assert.notEqual(init(['a', 'b']).status, 0);
  for (const args of [['--title', ' '], ['--name', ''], ['--hue', '361'], ['--hue', 'NaN']])
    assert.notEqual(init(args).status, 0);
  assert.deepEqual(readdirSync(empty), []);
  const current = init([], 'pnpm/11');
  assert.equal(current.status, 0, current.stderr);
  assert.match(current.stdout, /pnpm install/);
  assert.match(current.stdout, /pnpm run new-post hello/);
  assert.notEqual(init([]).status, 0);
  assert.deepEqual(contents(empty), contents(site).filter((file) => file !== 'package-lock.json'));
  const explicit = init(['with spaces', '--pm', 'npm'], 'pnpm/11');
  assert.equal(explicit.status, 0, explicit.stderr);
  assert.match(explicit.stdout, /npm install/);
  assert.match(explicit.stdout, /npm run new-post -- hello/);
  assert.deepEqual(contents(join(empty, 'with spaces')), contents(site));
  const profile = ['--title', '清晨 "雾"', '--name', "O'Neil", '--bio', '写作与摄影', '--hue', '0'];
  const personalized = init(['personal', ...profile]);
  assert.equal(personalized.status, 0, personalized.stderr);
  const configPath = 'src/config.ts';
  const configured = readFileSync(join(empty, 'personal', configPath), 'utf8');
  assert.ok(configured.includes(`env('PUBLIC_BLOG_TITLE', ${JSON.stringify(profile[1])})`));
  assert.ok(configured.includes(`name: "${profile[3]}"`));
  assert.ok(configured.includes('bio: "写作与摄影"'));
  assert.ok(configured.includes('description: ""'));
  assert.ok(!configured.includes('我的个人博客'));
  assert.ok(configured.includes('accentHue: 0,'));
  assert.ok(configured.includes('since: "' + new Date().toLocaleDateString('sv-SE') + '"'));
  const fromSource = join(work, 'personal-source');
  run(['run', 'create', '--', fromSource, '--no-install', ...profile]);
  assert.equal(readFileSync(join(fromSource, configPath), 'utf8'), configured);
  const files = contents(unpacked);
  assert.deepEqual(contents(site), files, 'ZIP 和安装器生成的文件不一致');
  for (const file of files) assert.equal(sha256(join(site, file)), sha256(join(unpacked, file)), file);
  for (const file of [
    '.env.example',
    '.gitignore',
    '.nvmrc',
    'package-lock.json',
    'pnpm-workspace.yaml',
    '.github/workflows/deploy.yml',
    'src/lib/echo-cli.mjs',
    'scripts/settings/index.html',
    'scripts/settings/form.js',
    'scripts/upgrade.mjs',
    'scripts/upgrade/legacy.json',
    manifestName,
  ]) {
    assert(files.includes(file), file);
  }
  assert.deepEqual(
    JSON.parse(readFileSync(join(site, manifestName))),
    JSON.parse(readFileSync(manifestName)),
  );
  assert.doesNotMatch(readFileSync(join(site, '.github/workflows/deploy.yml'), 'utf8'), /test:release|demo-downloads/);
  assert(!files.some((file) => /(?:^|\/)CHANGELOG| [2-9]\./.test(file)));
  const checkout = join(work, 'checkout');
  run(['run', 'create', '--', checkout, '--no-install']);
  assert.notEqual(
    spawnSync(process.execPath, ['packages/create-astro-echo/cli.mjs', checkout, '--no-install']).status,
    0,
  );
  assert.deepEqual(contents(checkout), files, '源码命令和 ZIP 的文件清单不一致');
  for (const file of files)
    assert.equal(sha256(join(checkout, file)), sha256(join(unpacked, file)), file);
  assert.deepEqual(
    files.filter((file) => file.startsWith('src/content/')),
    ['src/content/moments/.gitkeep', 'src/content/posts/.gitkeep'],
  );
  assert.deepEqual(
    files.filter((file) => file.startsWith('public/')),
    ['public/favicon.svg', 'public/icons/devicon/LICENSE'],
  );
  assert.deepEqual(JSON.parse(readFileSync(join(site, 'src/data/photos.json'))), []);
  assert(!JSON.parse(readFileSync(join(site, 'package.json'))).scripts.create);
  for (const file of files.filter((file) => file.startsWith('src/data/') || file === 'src/config.ts')) {
    assert.doesNotMatch(
      readFileSync(join(site, file), 'utf8'),
      /github\.com\/mostecho|\/demo\/|image-pipeline/,
      file,
    );
  }
  run(['ci', '--no-audit', '--no-fund'], site);
  run(['run', 'build', '--', '--local'], site);
  const home = readFileSync(join(site, 'dist/index.html'), 'utf8');
  assert.match(home, /还没有文章/);
  assert.doesNotMatch(home, /apple-touch-icon|\/demo\/echo\.svg/);
  assert.doesNotMatch(home, /npm run new-post/);
  assert.deepEqual(JSON.parse(readFileSync(join(site, 'dist/search.json'))), []);
  assert.doesNotMatch(readFileSync(join(site, 'dist/rss.xml'), 'utf8'), /<item>/);
  run(['run', 'new-post', '--', 'hello', '--title', '我的第一篇文章'], site);
  const tool = (name, ...args) =>
    execFileSync(process.execPath, ['scripts/' + name + '.mjs', ...args], { cwd: site, stdio: 'inherit' });
  tool('setup', '--name', 'Echo Test', '--hue', '188');
  run(['run', 'new-post', '--', 'first-post', '--draft'], site);
  const { editor } = await import(pathToFileURL(join(site, 'scripts/settings/model.mjs')).href);
  const snapshot = editor(site).read();
  assert.deepEqual(snapshot.issues, []);
  assert.equal(snapshot.fields.find((f) => f.id === 'navConfig.logo.image').value, '');
  const { symbols } = await import(pathToFileURL(join(site, 'scripts/settings/symbols.mjs')).href);
  const sprite = symbols(snapshot.icons);
  assert.ok(snapshot.icons.length > 0);
  for (const key of snapshot.icons) {
    assert.ok(sprite.includes(`<symbol id="${key}"`), `配置面板缺少图标 ${key}`);
  }
  assert.deepEqual(snapshot.fields.find((f) => f.id === 'articleConfig.sidebar.featured').value, []);
  assert.equal(snapshot.fields.find((f) => f.id === 'articleConfig.sidebar.recentLimit').value, 0);
  assert.deepEqual(
    snapshot.fields.filter((f) => f.value === undefined).map((f) => f.id),
    [],
    '新站中存在不可编辑项',
  );
  assert.equal(snapshot.fields.find((f) => f.id === 'authorConfig.name').value, 'Echo Test');
  assert.equal(snapshot.fields.find((f) => f.id === 'themeConfig.accentHue').value, 188);
  assert.deepEqual(
    snapshot.posts.map((post) => post.id),
    ['hello'],
  );
  // Install a simulated next release into the customized CLI site, using only
  // the scripts in the archives. Verify the new site and compare all old bytes.
  const tracked = [...files, 'src/content/posts/hello.md', 'src/content/posts/first-post.md'];
  const before = new Map(tracked.map((file) => [file, sha256(join(site, file))]));
  const pkg = JSON.parse(readFileSync(join(unpacked, 'package.json')));
  const number = pkg.version.split('.').map(Number);
  number[2]++;
  pkg.version = number.join('.');
  writeFileSync(join(unpacked, 'package.json'), json(pkg));
  const core = 'src/lib/format.ts';
  writeFileSync(join(unpacked, core), '\n// release upgrade test\n', { flag: 'a' });
  writeFileSync(join(unpacked, manifestName), json(createManifest(unpacked)));
  tool('upgrade', unpacked);
  for (const [file, digest] of before) assert.equal(sha256(join(site, file)), digest, file);
  tool('upgrade', unpacked, '--apply');
  assert.equal(sha256(join(site, core)), sha256(join(unpacked, core)));
  for (const [file, digest] of before) {
    if (![core, manifestName, 'package.json'].includes(file))
      assert.equal(sha256(join(site, file)), digest, file);
  }
  run(['run', 'verify'], site);
  assert.match(readFileSync(join(site, 'dist/rss.xml'), 'utf8'), /我的第一篇文章/);
  assert.doesNotMatch(readFileSync(join(site, 'dist/index.html'), 'utf8'), /还没有文章/);
  tool('upgrade', '--rollback');
  for (const [file, digest] of before) assert.equal(sha256(join(site, file)), digest, file);
  const sums = archives.map((file) => sha256(join(output, file)) + '  ' + file);
  writeFileSync(join(output, 'SHA256SUMS'), sums.join('\n') + '\n');
  console.log('已验证三种安装方式，' + files.length + ' 个文件逐一一致。');
} finally {
  rmSync(work, { recursive: true, force: true });
}

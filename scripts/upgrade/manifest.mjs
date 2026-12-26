// The release and the updater share this boundary. A manifest cannot opt user
// content, settings, deployment files or arbitrary paths into an upgrade.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const manifestName = 'echo-theme.json';
export const packageGroups = ['scripts', 'dependencies', 'devDependencies', 'overrides', 'engines'];
export const maintainerCommands = ['create', 'test:release'];
export const hash = (data) => (data == null ? null : createHash('sha256').update(data).digest('hex'));
export const fingerprint = (data) =>
  data == null ? null : hash(data.toString().replaceAll('\r\n', '\n'));
export const json = (value) => Buffer.from(JSON.stringify(value, null, 2) + '\n');

const coreRoots = [
  'src/components',
  'src/layouts',
  'src/lib',
  'src/pages',
  'src/scripts',
  'src/styles',
  'src/views',
  'scripts/settings',
  'scripts/upgrade',
];
const coreFiles = ['astro.config.mjs', 'package-lock.json', 'src/content.config.ts', 'src/env.d.ts'];
export const tools = [
  'browser-smoke.mjs',
  'build.mjs',
  'check-encrypted-build.mjs',
  'check-output.mjs',
  'config-source.mjs',
  'content-ids.d.mts',
  'content-ids.mjs',
  'doctor.mjs',
  'new-post.mjs',
  'optimize-images.mjs',
  'remark-article-widgets.mjs',
  'remark-math-usage.mjs',
  'remark-site-paths.mjs',
  'search-index.mjs',
  'site-settings.mjs',
  'setup.mjs',
  'staged-build.mjs',
  'sync-algolia.mjs',
  'theme.test.mjs',
  'upgrade.mjs',
];

export function isCore(file) {
  if (typeof file !== 'string' || file.toLowerCase() === 'src/styles/custom.css') return false;
  if (coreFiles.includes(file) || tools.some((name) => file === 'scripts/' + name)) return true;
  if (file === 'scripts/upgrade/legacy.json') return true;
  return (
    coreRoots.some((dir) => file.startsWith(dir + '/')) &&
    file
      .split('/')
      .every((name) => /^[a-zA-Z0-9_\[\]-][a-zA-Z0-9_.\[\]-]*$/.test(name) && !name.endsWith('.')) &&
    /\.(?:ts|tsx|astro|mjs|js|html|css)$/.test(file)
  );
}

// Do not follow even an intermediate symlink. Other file types are never managed.
export function inspect(root, file, directory = false) {
  const parts = file.split('/');
  let path = root;
  for (const [i, part] of parts.entries()) {
    path = join(path, part);
    const info = lstatSync(path, { throwIfNoEntry: false });
    if (!info) return;
    const folder = i + 1 < parts.length || directory;
    if (folder ? !info.isDirectory() : !info.isFile() || info.nlink !== 1)
      throw Error('请检查符号链接、硬链接或文件类型 ' + path);
    if (i + 1 === parts.length) return info;
  }
}

export function read(root, file) {
  return inspect(root, file) ? readFileSync(join(root, file)) : null;
}

export function parsePackage(bytes) {
  if (!bytes) throw Error('缺少 package.json，请在博客根目录操作。');
  const pkg = JSON.parse(bytes);
  if (!pkg.dependencies?.astro || !pkg.scripts?.build) throw Error('请检查 Echo 博客的 package.json。');
  return pkg;
}

export function loadManifest(bytes) {
  const { checksum, ...manifest } = JSON.parse(bytes);
  validate(manifest);
  if (checksum !== hash(json(manifest))) throw Error('主题清单校验失败，请还原原始清单。');
  return manifest;
}

export function validate(manifest) {
  if (
    manifest?.format !== 1 ||
    !/^\d{1,8}\.\d{1,8}\.\d{1,8}$/.test(manifest.version) ||
    !manifest.files?.['src/layouts/Base.astro'] ||
    !manifest.files['package-lock.json'] ||
    !manifest.files['scripts/build.mjs'] ||
    !manifest.package?.dependencies?.astro
  ) {
    throw Error('主题清单不完整或版本不支持。');
  }
  const names = new Set();
  for (const [file, digest] of Object.entries(manifest.files)) {
    if (!isCore(file) || names.has(file.toLowerCase()) || !/^[0-9a-f]{64}$/.test(digest))
      throw Error('主题清单包含无效路径或摘要 ' + file);
    names.add(file.toLowerCase());
  }
  for (const group of packageGroups) {
    const entries = manifest.package[group];
    if (
      !entries ||
      typeof entries !== 'object' ||
      Array.isArray(entries) ||
      Object.keys(entries).some(
        (key) =>
          ['__proto__', 'constructor', 'prototype'].includes(key) || typeof entries[key] !== 'string',
      )
    ) {
      throw Error('主题清单的 package.json 项无效 ' + group);
    }
  }
  return manifest;
}

// Maintainer only. Never derive the installed baseline from a customized site.
export function createManifest(root) {
  const pkg = parsePackage(read(root, 'package.json'));
  const groups = Object.fromEntries(packageGroups.map((k) => [k, pkg[k] ?? {}]));
  for (const name of maintainerCommands) delete groups.scripts[name];
  const paths = new Set(coreFiles);
  for (const name of tools) {
    const path = 'scripts/' + name;
    if (inspect(root, path)) paths.add(path);
  }
  for (const dir of coreRoots) {
    if (!inspect(root, dir, true)) continue;
    for (const rel of readdirSync(join(root, dir), { recursive: true })) {
      const file = dir + '/' + rel.replaceAll('\\', '/');
      if (isCore(file)) paths.add(file);
    }
  }
  const files = Object.fromEntries(
    [...paths].sort().map((file) => [file, fingerprint(read(root, file))]),
  );
  const manifest = validate({ format: 1, version: pkg.version, files, package: groups });
  return { ...manifest, checksum: hash(json(manifest)) };
}

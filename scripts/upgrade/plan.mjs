import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import {
  loadManifest,
  fingerprint,
  json,
  manifestName,
  packageGroups,
  parsePackage,
  read,
  validate,
} from './manifest.mjs';

// The two pre-manifest 0.1.0 distributions share a base. Identify a distribution
// by multiple independent files, then compare every changed path separately.
function legacy(root) {
  const { old, panel } = JSON.parse(readFileSync(new URL('./legacy.json', import.meta.url)));
  const anchors = ['scripts/theme.test.mjs', 'scripts/doctor.mjs', 'src/lib/nav.ts'];
  const matches = (files) =>
    anchors.filter((file) => fingerprint(read(root, file)) === files[file]).length >= 2;
  if (matches(old.files)) return validate(old);
  if (matches(panel.files))
    return validate({
      ...old,
      files: { ...old.files, ...panel.files },
      package: { ...old.package, scripts: panel.scripts },
    });
  throw Error('没有可识别的升级基线。请从同版本的原始安装包还原 echo-theme.json，勿使用新版清单。');
}

function compareVersions(left, right) {
  const parts = right.split('.').map(Number);
  for (const [i, n] of left.split('.').map(Number).entries()) {
    if (n !== parts[i]) return n - parts[i];
  }
  return 0;
}

function mergePackage(current, base, next, conflicts, kept) {
  const merged = structuredClone(current);
  for (const group of packageGroups) {
    const from = base.package[group];
    const to = next.package[group];
    for (const name of new Set([...Object.keys(from), ...Object.keys(to)])) {
      const local = current[group]?.[name];
      const key = 'package.json → ' + group + '.' + name;
      if (local === to[name]) continue;
      if (from[name] === to[name]) {
        kept.push(key);
      } else if (from[name] !== local) {
        conflicts.push(key);
      } else if (Object.hasOwn(to, name)) {
        (merged[group] ??= {})[name] = to[name];
      } else {
        delete merged[group][name];
      }
    }
  }
  // A site's own name and release number may be independent of the template.
  if (current.name === 'echo-theme' && current.version === base.version) merged.version = next.version;
  return merged;
}

// A template-only version bump should not block a site with its own npm name
// or extra packages. Compare the complete previous lock before allowing this.
function onlyVersionChanged(bytes, base) {
  const lock = JSON.parse(bytes);
  if (!lock.packages?.['']) return false;
  lock.version = lock.packages[''].version = base.version;
  return fingerprint(json(lock)) === base.files['package-lock.json'];
}

export function plan(root, source) {
  const original = read(root, manifestName);
  const pkg = read(root, 'package.json');
  const current = parsePackage(pkg);
  if (!read(root, 'src/config.ts')) throw Error('请在已有的 Echo 博客根目录运行。');
  const base = original ? loadManifest(original) : legacy(root);
  const incoming = read(source, manifestName);
  if (!incoming) throw Error('新版目录中未找到 echo-theme.json，请先解压完整主题。');
  const next = loadManifest(incoming);
  const upstream = parsePackage(read(source, 'package.json'));
  if (upstream.version !== next.version || upstream.name !== 'echo-theme')
    throw Error('新版主题版本与清单不符。');
  for (const group of packageGroups) {
    for (const [key, value] of Object.entries(next.package[group])) {
      if (upstream[group]?.[key] !== value) throw Error('新版 package.json 与清单不符 ' + key);
    }
  }
  const order = compareVersions(next.version, base.version);
  if (order < 0) throw Error('不支持降级，请使用 --rollback 恢复最近一次升级。');
  if (order === 0 && !isDeepStrictEqual(base, next))
    throw Error('版本号相同但主题清单不同，请检查发行包。');

  const changes = [],
    conflicts = [],
    kept = [];
  const names = new Set([...Object.keys(base.files), ...Object.keys(next.files)]);
  if (new Set([...names].map((name) => name.toLowerCase())).size !== names.size)
    throw Error('主题路径仅大小写不同，无法安全升级。');
  for (const file of names) {
    const from = base.files[file] ?? null;
    const to = next.files[file] ?? null;
    const after = to === null ? null : read(source, file);
    if (fingerprint(after) !== to) throw Error('新版文件缺失或摘要不符 ' + file);
    const before = read(root, file);
    // Validate the release lock above, but keep pnpm sites on their own lockfile.
    if (file === 'package-lock.json' && !before && read(root, 'pnpm-lock.yaml')) continue;
    const local = fingerprint(before);
    if (local === to) continue;
    if (
      from === to ||
      (file === 'package-lock.json' && local !== from && before && onlyVersionChanged(after, base))
    )
      kept.push(file);
    else if (local !== from) conflicts.push(file);
    else changes.push({ file, before, after });
  }
  const merged = mergePackage(current, base, next, conflicts, kept);
  if (!isDeepStrictEqual(current, merged))
    changes.push({ file: 'package.json', before: pkg, after: json(merged) });
  if (!isDeepStrictEqual(base, next) || !original)
    changes.push({ file: manifestName, before: original, after: incoming });
  return { from: base.version, to: next.version, changes, conflicts, kept, legacy: !original };
}

import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { createManifest, json, manifestName } from './upgrade/manifest.mjs';

const manifest = createManifest(process.cwd());
if (process.argv.includes('--check')) {
  if (!isDeepStrictEqual(manifest, JSON.parse(readFileSync(manifestName)))) {
    throw Error('升级清单与发行源码不一致，请维护者在干净示例仓库运行 node scripts/theme-manifest.mjs。');
  }
} else {
  writeFileSync(manifestName, json(manifest));
}
console.log('Echo ' + manifest.version + ' · ' + Object.keys(manifest.files).length + ' 个主题文件');

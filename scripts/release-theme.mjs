import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { optimizeImages } from './optimize-images.mjs';
import { stageTheme } from './stage-theme.mjs';

// 从演示站独立打包，只复制发布所需的文件。
const output = resolve('output');
mkdirSync(output, { recursive: true });
const temporary = mkdtempSync(join(output, '.theme-'));
const name = 'echo-theme';

try {
  await optimizeImages();
  stageTheme(join(temporary, name));
  const archive = `${name}.zip`;
  const options = { cwd: temporary, env: { ...process.env, COPYFILE_DISABLE: '1' } };
  if (process.platform === 'linux') execFileSync('zip', ['-qr', archive, name], options);
  else execFileSync('tar', ['--format=zip', '-cf', archive, name], options);
  renameSync(join(temporary, archive), join(output, archive));
  console.log(`已生成 output/${archive}`);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

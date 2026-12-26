import { lstat, mkdir, mkdtemp, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';

// Keep the previous site available until generation and validation both succeed.
export async function stagedBuild(root, generateAndCheck) {
  const output = join(root, 'output');
  const dist = join(root, 'dist');
  await mkdir(output, { recursive: true });
  const stage = await mkdtemp(join(output, '.echo-build-'));
  const next = join(stage, 'next');
  const previous = join(stage, 'previous');
  let preserve = false;
  try {
    await generateAndCheck(next);
    if (!(await lstat(next)).isDirectory()) throw new Error('未生成站点目录。');
    const current = await lstat(dist).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (current && !current.isDirectory()) throw new Error('dist 不是普通目录，请检查文件或符号链接。');
    if (current) await rename(dist, previous);
    try {
      await rename(next, dist);
    } catch (error) {
      if (current) {
        preserve = true;
        try { await rename(previous, dist); }
        catch (restoreError) {
          throw new AggregateError([error, restoreError], `替换失败，旧站点保存在 ${previous}`, { cause: restoreError });
        }
        preserve = false;
      }
      throw error;
    }
  } finally {
    if (!preserve) await rm(stage, { recursive: true, force: true }).catch(error => {
      console.warn(`临时构建目录未清理：${stage}（${error.message}）`);
    });
  }
}

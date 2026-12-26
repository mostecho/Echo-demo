// Store only files that will change. The journal is written before any replacement,
// and the baseline is always committed last. Rollback also works after interruption.
import { randomUUID } from 'node:crypto';
import { closeSync, mkdirSync, openSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { hash, inspect, isCore, json, manifestName, read } from './manifest.mjs';

const directory = 'output/theme-upgrade';
const pending = directory + '/pending.json';
const last = directory + '/last.json';
const lock = directory + '/operation.lock';

export function checkPending(root) {
  if (inspect(root, pending)) throw Error('检测到未完成的升级，请先运行 --rollback。');
}

function checkPath(file) {
  if (!isCore(file) && !['package.json', manifestName].includes(file))
    throw Error('升级包含不允许的路径 ' + file);
}

function withLock(root, operation) {
  inspect(root, directory, true);
  mkdirSync(join(root, directory), { recursive: true, mode: 0o700 });
  const path = join(root, lock);
  let fd;
  try {
    fd = openSync(path, 'wx', 0o600);
  } catch (error) {
    if (error.code === 'EEXIST') throw Error('已有升级任务，确认进程已退出后再移走 ' + lock, { cause: error });
    throw error;
  }
  try {
    writeFileSync(fd, String(process.pid));
    return operation();
  } finally {
    closeSync(fd);
    unlinkSync(path);
  }
}

function checkCurrent(root, file, expected) {
  if (hash(read(root, file)) !== expected) throw Error('文件已在其他地方修改 ' + file);
}

function replace(root, file, expected, next, mode = 0o644) {
  const target = join(root, file);
  if (next === null) {
    checkCurrent(root, file, expected);
    unlinkSync(target);
    return;
  }
  inspect(root, file);
  mkdirSync(dirname(target), { recursive: true });
  const temp = target + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(temp, next, { flag: 'wx', mode, flush: true });
    checkCurrent(root, file, expected);
    renameSync(temp, target);
  } catch (error) {
    try {
      unlinkSync(temp);
    } catch (cleanup) {
      if (cleanup.code !== 'ENOENT') {
        throw new AggregateError([error, cleanup], error.message + '，无法清理 ' + temp, { cause: cleanup });
      }
    }
    throw error;
  }
}

function backup(root, changes) {
  const files = changes.map(({ file, before, after }) => ({
    file,
    data: before?.toString('base64') ?? null,
    mode: (inspect(root, file)?.mode ?? 0o644) & 0o777,
    before: hash(before),
    after: hash(after),
  }));
  return journalFor(files);
}

function restore(root, journal) {
  const { format, files, checksum } = journal;
  if (format !== 1 || !Array.isArray(files) || !files.length || checksum !== hash(json(files)))
    throw Error('升级备份校验失败。');
  const todo = [];
  for (const { file, data, before, after, mode } of files) {
    checkPath(file);
    const original = data == null ? null : Buffer.from(data, 'base64');
    if (hash(original) !== before) throw Error('原文件校验失败 ' + file);
    const current = hash(read(root, file));
    if (current === before) continue;
    if (current !== after) throw Error('升级后又修改了文件，请先备份并处理 ' + file);
    todo.push({ file, after, original, mode });
  }
  for (const { file, after, original, mode } of todo.reverse())
    replace(root, file, after, original, mode);
}

export function rollback(root) {
  return withLock(root, () => {
    const file = inspect(root, pending) ? pending : last;
    const journal = read(root, file);
    if (!journal) throw Error('找不到可回退的升级。');
    restore(root, JSON.parse(journal));
    unlinkSync(join(root, file));
  });
}

export function apply(root, plan) {
  if (plan.conflicts.length) throw Error('有未解决的冲突，未写入。');
  if (!plan.changes.length) return;
  withLock(root, () => {
    checkPending(root);
    inspect(root, last);
    for (const { file, before } of plan.changes) {
      checkPath(file);
      checkCurrent(root, file, hash(before));
    }
    const journal = backup(root, plan.changes);
    replace(root, pending, null, json(journal), 0o600);
    let count = 0;
    try {
      for (const { file, after } of plan.changes) {
        const { before, mode } = journal.files[count];
        replace(root, file, before, after, mode);
        count++;
      }
      for (const { file, after } of journal.files) checkCurrent(root, file, after);
      renameSync(join(root, pending), join(root, last));
    } catch (error) {
      try {
        if (count) restore(root, journalFor(journal.files.slice(0, count)));
        unlinkSync(join(root, pending));
      } catch (recovery) {
        throw new AggregateError([error, recovery],
          error.message + '。回退未完成，保留 ' + pending + '，请运行 --rollback。' + recovery.message,
          { cause: recovery },
        );
      }
      throw Error(error.message + '。已撤销本次写入。', { cause: error });
    }
  });
}

function journalFor(files) {
  return { format: 1, files, checksum: hash(json(files)) };
}

#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { cpSync, lstatSync, mkdirSync, readdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const template = fileURLToPath(new URL('./template/', import.meta.url));
const templateNames = new Map([
  ['gitignore.txt', '.gitignore'],
  ['lockfile.json', 'package-lock.json'],
]);

function createProject(directory, install) {
  const [major, minor, patch] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && (minor < 23 || (minor === 23 && patch < 4)))) {
    throw new Error(`需要 Node.js 22.23.4 或更高版本，当前为 ${process.versions.node}。`);
  }

  const target = resolve(directory);
  const existing = lstatSync(target, { throwIfNoEntry: false });
  if (existing && (!existing.isDirectory() || readdirSync(target).length)) {
    throw new Error(`目标必须为空目录：${target}`);
  }

  const files = readdirSync(template);
  mkdirSync(target, { recursive: true });
  for (const file of files) {
    cpSync(join(template, file), join(target, templateNames.get(file) ?? file), {
      recursive: true,
      force: false,
      errorOnExist: true,
    });
  }
  console.log(`Echo 博客已创建：${target}`);

  if (install) {
    const npmCli = process.env.npm_execpath;
    const viaNode = npmCli && basename(npmCli) === 'npm-cli.js';
    const windows = process.platform === 'win32';
    const command = viaNode ? process.execPath : windows ? 'npm.cmd' : 'npm';
    const args = viaNode ? [npmCli, 'ci'] : ['ci'];
    const result = spawnSync(command, args, { cwd: target, stdio: 'inherit', shell: !viaNode && windows });
    if (result.status !== 0) {
      throw new Error(`依赖安装未完成，请进入 ${target} 后重试 npm ci。`);
    }
  }

  console.log('进入项目目录后运行：');
  if (!install) console.log('  npm ci');
  console.log('  npm run setup  # 设置站点名和作者');
  console.log('  npm run dev    # 打开终端显示的预览地址');
  console.log('建站与迁移教程：https://mostecho.github.io/Echo-docs/');
}

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      'no-install': { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log('用法：npm create astro-echo [目录] [-- --no-install]');
  } else {
    if (positionals.length > 1) throw new Error('请只填写一个目标目录。');
    createProject(positionals[0] ?? 'astro-echo', !values['no-install']);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

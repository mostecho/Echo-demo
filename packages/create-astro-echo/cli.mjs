#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { cpSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const template = fileURLToPath(new URL('./template/', import.meta.url));
const packaged = !!lstatSync(template, { throwIfNoEntry: false });
const templateNames = new Map([
  ['gitignore.txt', '.gitignore'],
  ['lockfile.json', 'package-lock.json'],
]);

const agent = process.env.npm_config_user_agent ?? '';
const defaultManager = agent.startsWith('pnpm/') ? 'pnpm' : 'npm';

function installDependencies(target, pm) {
  // Only fixed commands reach the Windows shell. The destination is passed as cwd.
  const windows = process.platform === 'win32';
  const npmCli = process.env.npm_execpath;
  const viaNode = pm === 'npm' && npmCli && basename(npmCli) === 'npm-cli.js';
  const command = viaNode ? process.execPath : windows ? pm + '.cmd' : pm;
  const args = viaNode ? [npmCli, 'install'] : ['install'];
  const result = spawnSync(command, args, {
    cwd: target,
    stdio: 'inherit',
    shell: !viaNode && windows,
  });
  if (result.status !== 0) {
    const reason = result.error?.code === 'ENOENT' ? '未找到 ' + pm : '依赖安装未完成';
    throw new Error(reason + '。文件已保留，请进入 ' + target + ' 后重试 ' + pm + ' install。');
  }
}

function initialValues({ title, name, bio, hue }) {
  for (const [key, value] of Object.entries({ title, name })) {
    if (value !== undefined && !value.trim()) throw Error('--' + key + ' 不能为空。');
  }
  if (hue !== undefined && (!/^\d{1,3}$/.test(hue) || Number(hue) > 360))
    throw Error('--hue 必须是 0 到 360 的整数。');
  const today = new Date();
  return {
    title: title?.trim(), name: name?.trim(), bio: bio?.trim(),
    hue: hue === undefined ? undefined : Number(hue) % 360,
    since: today.toLocaleDateString('sv-SE'), year: today.getFullYear(),
  };
}

function configure(target, fields, values) {
  const file = join(target, 'src/config.ts');
  let source = readFileSync(file, 'utf8');
  for (const [key, start, end] of fields) {
    if (values[key] === undefined) continue;
    source = source.slice(0, start) + JSON.stringify(values[key]) + source.slice(end);
  }
  writeFileSync(file, source);
}

async function createProject(directory, pm, install, values) {
  if (!['npm', 'pnpm'].includes(pm)) throw new Error('--pm 仅支持 npm 或 pnpm。');
  if (!directory.trim()) throw new Error('目标目录不能为空字符串。');
  const [major, minor, patch] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && (minor < 23 || (minor === 23 && patch < 4)))) {
    throw new Error(`需要 Node.js 22.23.4 或更高版本，当前为 ${process.versions.node}。`);
  }

  const target = resolve(directory);
  const existing = lstatSync(target, { throwIfNoEntry: false });
  if (existing && (!existing.isDirectory() || readdirSync(target).length)) {
    throw new Error(`目标必须为空目录：${target}`);
  }

  let fields;
  if (packaged) {
    fields = JSON.parse(readFileSync(new URL('./package.json', import.meta.url))).initialFields;
    mkdirSync(target, { recursive: true });
    for (const file of readdirSync(template)) {
      if (pm === 'pnpm' && file === 'lockfile.json') continue;
      cpSync(join(template, file), join(target, templateNames.get(file) ?? file), {
        recursive: true,
        force: false,
        errorOnExist: true,
      });
    }
  } else {
    // A repository checkout builds the same clean template as the standalone installer.
    if (!lstatSync(new URL('../../node_modules/typescript', import.meta.url), { throwIfNoEntry: false })) {
      throw new Error('请先在 Echo-demo 目录运行 npm install，再执行 npm run create。');
    }
    const { stageTheme, initialFields } = await import('../../scripts/stage-theme.mjs');
    stageTheme(target, pm);
    fields = initialFields(target);
  }
  configure(target, fields, values);
  console.log(`Echo 博客已创建：${target}`);

  if (install) installDependencies(target, pm);
  if (target !== process.cwd()) console.log('  cd ' + JSON.stringify(directory));
  if (!install) console.log('  ' + pm + ' install');
  const run = pm + ' run ';
  console.log('  ' + run + 'dev');
  console.log('\n配置面板  ' + run + 'config');
  console.log('新建文章  ' + run + 'new-post ' + (pm === 'npm' ? '-- ' : '') + 'hello');
  console.log('配置参考  https://mostecho.github.io/Echo-docs/getting-started/first-blog/');
}

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      pm: { type: 'string', default: defaultManager },
      title: { type: 'string' },
      name: { type: 'string' },
      bio: { type: 'string' },
      hue: { type: 'string' },
      'no-install': { type: 'boolean' },
    },
  });
  if (values.help) {
    const command = packaged ? 'create-astro-echo' : 'npm run create --';
    console.log('用法：' + command + ' init [目录] [--pm npm|pnpm] [--no-install]');
    console.log('配置：[--title 站点名] [--name 作者] [--bio 简介] [--hue 0-360]');
    console.log('省略目录时使用当前空目录。');
    console.log('默认跟随启动命令选择 npm 或 pnpm。--no-install 仅生成文件。');
  } else {
    const init = positionals[0] === 'init';
    if (init) positionals.shift();
    if (positionals.length > 1) throw new Error('请只填写一个目标目录。');
    const fallback = init ? '.' : packaged ? 'astro-echo' : '../my-blog';
    await createProject(positionals[0] ?? fallback, values.pm, !values['no-install'], initialValues(values));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

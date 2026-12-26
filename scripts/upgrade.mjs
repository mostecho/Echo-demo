import { existsSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { plan } from './upgrade/plan.mjs';
import { apply, checkPending, rollback } from './upgrade/transaction.mjs';

const pnpm = existsSync('pnpm-lock.yaml') && !existsSync('package-lock.json');
const upgrade = 'node scripts/upgrade.mjs';
const verify = pnpm ? 'pnpm install 和 pnpm run verify' : 'npm ci 和 npm run verify';
const help = `在当前博客根目录执行，参数为已解压的可信新版主题目录。
  ${upgrade} ../echo-theme           只预览改动
  ${upgrade} ../echo-theme --apply   备份并升级
  ${upgrade} --rollback              撤销最近一次升级
旧版可用 node ../echo-theme/scripts/upgrade.mjs 替代 ${upgrade}`;

function contains(parent, child) {
  const path = relative(parent, child);
  return !isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep);
}

function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      apply: { type: 'boolean' },
      rollback: { type: 'boolean' },
    },
  });
  if (values.help) return console.log(help);
  const root = realpathSync('.');
  if (values.rollback) {
    if (values.apply || positionals.length) throw Error(help);
    rollback(root);
    console.log(`已回退主题源码。请运行 ${verify} 重新验证。`);
    return;
  }
  if (positionals.length !== 1) throw Error(help);
  checkPending(root);
  const source = realpathSync(positionals[0]);
  if (contains(root, source) || contains(source, root)) throw Error('请将新版主题解压到博客目录外。');
  const result = plan(root, source);
  console.log('Echo ' + result.from + ' → ' + result.to + (result.legacy ? '（识别到旧版模板）' : ''));
  console.log('保留文章、页面数据、站点配置、自定义 CSS、静态资源、环境变量和部署设置。');
  for (const file of result.kept) console.log('保留本地', file);
  for (const { file, before, after } of result.changes)
    console.log(before === null ? '新增' : after === null ? '移除' : '更新', file);
  for (const file of result.conflicts) console.error('冲突', file);
  if (result.conflicts.length) throw Error('未写入。请先备份并手动合并冲突项，再预检。');
  if (!result.changes.length) return console.log('主题已是此版本，无需改动。');
  console.log('共 ' + result.changes.length + ' 个文件。');
  if (!values.apply) return console.log('仅预检，未写入。确认后在原命令末尾加 --apply。');
  apply(root, result);
  console.log(`已升级，备份保存在 output/theme-upgrade/last.json。请运行 ${verify}。`);
  console.log(`如需回退，执行 ${upgrade} --rollback`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

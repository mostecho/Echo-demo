// This file also runs before dependencies are available. Keep it Node-only.
import { existsSync, lstatSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const project = (name) => join(root, name);
const repository = 'https://github.com/mostecho/Echo-demo';
const command = process.argv[2];
const pm = process.env.npm_config_user_agent?.startsWith('pnpm/') ? 'pnpm' : 'npm';

function banner() {
  // A blog can have its own npm name and version independent of the theme.
  const manifest = project('echo-theme.json');
  const source = existsSync(manifest) ? manifest : project('package.json');
  const { version } = JSON.parse(readFileSync(source, 'utf8'));
  const { stdout, env } = process;
  if (env.CI || stdout.columns < 60) {
    console.log(`Echo v${version} · ${repository}`);
    return;
  }

  const color = stdout.isTTY && stdout.hasColors() && env.TERM !== 'dumb' && !('NO_COLOR' in env);
  const accent = (line) => (color ? `\x1b[1;36m${line}\x1b[0m` : line);
  const center = (text) => ' '.repeat(Math.max(0, Math.floor((58 - text.length) / 2))) + text;
  const logo = [
    '●●●●●●    ●●●●   ●    ●    ●●●● ',
    '●        ●    ●  ●    ●   ●    ●',
    '●        ●       ●    ●   ●    ●',
    '●●●●●    ●       ●●●●●●   ●    ●',
    '●        ●       ●    ●   ●    ●',
    '●        ●    ●  ●    ●   ●    ●',
    '●●●●●●    ●●●●   ●    ●    ●●●● ',
  ];
  console.log(
    [
      '',
      '==================[ Astro Theme · Echo ]==================',
      '',
      ...logo.map((line) => accent(center(line).trimEnd())),
      '',
      center('version ' + version),
      '='.repeat(58),
      center('GitHub  ' + repository),
      '',
    ].join('\n'),
  );
}

function checkDev() {
  const [major, minor, patch] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && (minor < 23 || (minor === 23 && patch < 4)))) {
    throw Error(`当前 Node.js ${process.versions.node}，请切换到 22.23.4 或更高版本，再运行 ${pm} install。`);
  }
  const bin = process.platform === 'win32' ? 'astro.cmd' : 'astro';
  const required = ['.bin/' + bin, 'astro/package.json', 'typescript/package.json', 'vite/package.json'];
  if (required.some((file) => !existsSync(project('node_modules/' + file)))) {
    const install = pm === 'pnpm' ? 'pnpm install --prod=false' : 'npm ci --include=dev';
    throw Error(`开发依赖不完整。请在博客根目录运行 ${install}，再运行 ${pm} run dev。`);
  }
}

function serverRunning(name) {
  const lock = project('.astro/' + name + '.json');
  if (!existsSync(lock)) return false;
  try {
    const { pid } = JSON.parse(readFileSync(lock, 'utf8'));
    if (!Number.isSafeInteger(pid) || pid <= 0) return false;
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error instanceof SyntaxError || error.code === 'ESRCH') return false;
    if (error.code === 'EPERM') return true;
    throw error;
  }
}

function clean() {
  if (process.argv.length > 3) throw Error('清理命令不接受路径或参数，请直接运行 node src/lib/echo-cli.mjs clean。');
  const targets = ['dist', '.astro', 'node_modules/.astro', 'node_modules/.vite'];
  // Validate every target and its parent before touching any generated files.
  for (const name of ['node_modules', ...targets]) {
    const stat = lstatSync(project(name), { throwIfNoEntry: false });
    if (stat && !stat.isDirectory()) throw Error('请先检查文件或符号链接 ' + name);
  }
  if (serverRunning('dev') || serverRunning('preview')) {
    throw Error('请先停止 Astro 开发和预览服务，再运行 node src/lib/echo-cli.mjs clean。');
  }
  const folders = targets.filter((name) => existsSync(project(name)));
  for (const name of folders) {
    rmSync(project(name), { recursive: true, maxRetries: 3 });
    console.log('INFO  已清理 ' + name + '/');
  }
  if (!folders.length) console.log('INFO  没有需要清理的构建产物或缓存。');
}

try {
  banner();
  if (command === 'dev') checkDev();
  if (command === 'clean') clean();
  if (command === 'install' && !process.env.CI) console.log(`INFO  本地启动  ${pm} run dev`);
} catch (error) {
  console.error('Echo  ' + error.message);
  process.exitCode = 1;
}

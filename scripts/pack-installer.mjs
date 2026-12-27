import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { initialFields, stageTheme } from './stage-theme.mjs';

const npmCli = process.env.npm_execpath;
if (!npmCli || basename(npmCli) !== 'npm-cli.js') {
  throw new Error('请通过 npm run test:release 打包。');
}

const output = resolve('output');
mkdirSync(output, { recursive: true });
const temporary = mkdtempSync(join(output, '.initializer-'));
try {
  for (const name of ['cli.mjs', 'package.json', 'README.md']) {
    cpSync(join('packages/create-astro-echo', name), join(temporary, name));
  }
  cpSync('LICENSE', join(temporary, 'LICENSE'));
  const template = join(temporary, 'template');
  stageTheme(template);
  // Publishing the source folder directly would omit the generated template.
  const manifest = join(temporary, 'package.json');
  const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
  delete pkg.private;
  pkg.initialFields = initialFields(template);
  writeFileSync(manifest, JSON.stringify(pkg, null, 2) + '\n');
  // npm pack filters these names even when they belong to a scaffold.
  renameSync(join(template, '.gitignore'), join(template, 'gitignore.txt'));
  renameSync(join(template, 'package-lock.json'), join(template, 'lockfile.json'));
  execFileSync(process.execPath, [npmCli, 'pack', '--pack-destination', output, '--loglevel=error'], {
    cwd: temporary,
    stdio: 'inherit',
  });
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

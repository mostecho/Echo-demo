import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { optimizeImages } from './optimize-images.mjs';

// 从演示站独立打包，只复制发布所需的文件。
const output = resolve('output');
mkdirSync(output, { recursive: true });
const temporary = mkdtempSync(join(output, '.theme-'));
const name = 'echo-theme';
const root = join(temporary, name);
const copy = (source, target = source) => cpSync(source, join(root, target), {
  recursive: true,
  filter: path => path === source || !/(?:^|[\\/])\.[^\\/]+$| \d+\.[^\\/]+$|\.log$/i.test(path),
});

try {
  await optimizeImages();
  for (const path of [
    '.env.example', '.gitignore', '.nvmrc', '.github/workflows/deploy.yml', 'LICENSE', 'package-lock.json',
    'astro.config.mjs', 'netlify.toml', 'vercel.json', 'tsconfig.json',
    'src', 'public/demo', 'public/favicon.svg', 'public/icons/devicon/LICENSE',
  ]) copy(path);
  for (const file of [
    'build.mjs', 'check-encrypted-build.mjs', 'check-output.mjs', 'content-ids.d.mts',
    'content-ids.mjs', 'doctor.mjs', 'new-post.mjs', 'optimize-images.mjs', 'remark-article-widgets.mjs',
    'remark-math-usage.mjs', 'remark-site-paths.mjs', 'search-index.mjs', 'sync-algolia.mjs', 'setup.mjs', 'site-settings.mjs', 'theme.test.mjs',
  ]) copy(`scripts/${file}`);
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  delete pkg.scripts['release:theme'];
  writeFileSync(join(root, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
  const readme = readFileSync('README.md', 'utf8').replace(/<!-- maintainer -->[\s\S]*?<!-- \/maintainer -->\s*/, '');
  writeFileSync(join(root, 'README.md'), readme);
  const manifest = join(root, 'src/data/photos.json');
  for (const { id, file } of JSON.parse(readFileSync(manifest, 'utf8'))) {
    copy(join('assets/gallery-originals', file));
    for (const size of ['sm', 'md', 'lg']) copy(`public/photos/${id}-${size}.webp`);
  }
  const archive = `${name}.zip`;
  const options = { cwd: temporary, env: { ...process.env, COPYFILE_DISABLE: '1' } };
  if (process.platform === 'linux') execFileSync('zip', ['-qr', archive, name], options);
  else execFileSync('tar', ['--format=zip', '-cf', archive, name], options);
  renameSync(join(temporary, archive), join(output, archive));
  console.log(`已生成 output/${archive}`);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

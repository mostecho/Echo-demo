import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function stageTheme(destination) {
  const copy = (source) => cpSync(source, join(destination, source), {
    recursive: true,
    filter: (file) => file === source || !/(?:^|[\\/])\.[^\\/]+$| \d+\.[^\\/]+$|\.log$/i.test(file),
  });

  for (const file of [
    '.env.example', '.gitignore', '.nvmrc', '.github/workflows/deploy.yml', 'LICENSE', 'package-lock.json',
    'astro.config.mjs', 'netlify.toml', 'vercel.json', 'tsconfig.json',
    'src', 'public/demo', 'public/favicon.svg', 'public/icons/devicon/LICENSE',
  ]) copy(file);

  for (const file of [
    'build.mjs', 'check-encrypted-build.mjs', 'check-output.mjs', 'content-ids.d.mts',
    'content-ids.mjs', 'doctor.mjs', 'new-post.mjs', 'optimize-images.mjs', 'remark-article-widgets.mjs',
    'remark-math-usage.mjs', 'remark-site-paths.mjs', 'search-index.mjs', 'sync-algolia.mjs', 'setup.mjs', 'site-settings.mjs', 'theme.test.mjs',
  ]) copy(`scripts/${file}`);

  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  delete pkg.scripts['release:theme'];
  delete pkg.scripts['pack:installer'];
  writeFileSync(join(destination, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');

  const readme = readFileSync('README.md', 'utf8')
    .replace(/<!-- github-template -->[\s\S]*?<!-- \/github-template -->\s*/, '')
    .replace(/<!-- maintainer -->[\s\S]*?<!-- \/maintainer -->\s*/, '');
  writeFileSync(join(destination, 'README.md'), readme);
  const manifest = JSON.parse(readFileSync(join(destination, 'src/data/photos.json'), 'utf8'));
  for (const { id, file } of manifest) {
    copy(join('assets/gallery-originals', file));
    for (const size of ['sm', 'md', 'lg']) copy(`public/photos/${id}-${size}.webp`);
  }
}

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { configValue, parse } from './config-source.mjs';
import { createManifest, json, maintainerCommands, manifestName, read } from './upgrade/manifest.mjs';

// All three ways to create a site share the same defaults. Change literal values in
// the copy so comments, type annotations and environment overrides remain editable.
const today = new Date().toLocaleDateString('sv-SE');
const starter = {
  'src/config.ts': {
    siteConfig: { since: today, subtitle: '记录生活，分享所学。', description: '', publicUrl: '' },
    navConfig: { 'logo.image': '' },
    seoConfig: { defaultImage: '' },
    commentDefaults: { provider: 'none', envId: '', region: '' },
    authorConfig: {
      name: '我',
      avatar: '',
      bio: '',
      techStack: [],
      motto: '',
      social: [{ name: 'RSS', href: '/rss.xml', icon: 'rss', rail: true }],
    },
    footerConfig: { startYear: Number(today.slice(0, 4)), runtime: false },
  },
  'src/data/article.ts': { articleConfig: { 'sidebar.featured': [], 'sidebar.recentLimit': 0 } },
  'src/data/about.ts': {
    aboutConfig: {
      description: '关于我',
      intro: '',
      tags: [],
      skills: [],
      personality: null,
      experienceTitle: '',
      experiences: [],
      cards: [],
      anime: [],
      games: [],
      milestone: null,
      story: '',
    },
  },
  'src/data/gallery.ts': { galleryConfig: { enable: false }, ALBUM_DESC: { '': {} } },
  'src/data/friends.ts': { friendsConfig: { enable: false }, FRIENDS: { '': [] } },
  'src/data/timeline.ts': { timelineConfig: { enable: false }, TIMELINE: { '': [] } },
  'src/data/tools.ts': { toolsConfig: { enable: false }, TOOLS: { '': [] } },
};

function starterConfig(file, source, blocks) {
  const tree = parse(file, source);
  const edits = [];
  for (const [block, values] of Object.entries(blocks)) {
    for (const [key, value] of Object.entries(values)) {
      const node = configValue(tree, block, key);
      if (!node) throw Error(`无法初始化 ${file} 的 ${block}.${key}，请核对模板字段。`);
      edits.push({ start: node.getStart(tree), end: node.end, text: JSON.stringify(value) });
    }
  }
  for (const { start, end, text } of edits.sort((a, b) => b.start - a.start)) {
    source = source.slice(0, start) + text + source.slice(end);
  }
  parse(file, source);
  return source;
}

export function stageTheme(destination, pm = 'npm') {
  const root = dirname(import.meta.dirname);
  const output = (file, data) => {
    const path = join(destination, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data, { flag: 'wx' });
  };

  // Keep the release boundary identical to the updater's. Never scan posts, public
  // uploads, gallery originals or the developer's environment for starter files.
  const baseline = createManifest(root);
  for (const file of Object.keys(baseline.files)) {
    if (pm === 'pnpm' && file === 'package-lock.json') continue;
    output(file, read(root, file));
  }
  for (const file of [
    '.env.example',
    '.gitignore',
    '.nvmrc',
    'LICENSE',
    'SECURITY.md',
    'netlify.toml',
    'pnpm-workspace.yaml',
    'vercel.json',
    'tsconfig.json',
    'public/favicon.svg',
    'public/icons/devicon/LICENSE',
    'src/styles/custom.css',
  ])
    output(file, read(root, file));

  const workflow = '.github/workflows/deploy.yml';
  output(workflow, read(root, workflow).toString().replace(/^ +# demo-downloads[\s\S]*?# end-demo-downloads\r?\n/m, ''));

  const dataFiles = [
    '404',
    'about',
    'archive',
    'article',
    'categories',
    'friends',
    'gallery',
    'guestbook',
    'home',
    'moments',
    'posts',
    'series',
    'tags',
    'timeline',
    'tools',
  ].map((key) => `src/data/${key}.ts`);
  for (const file of ['src/config.ts', ...dataFiles]) {
    const source = read(root, file).toString();
    output(file, starter[file] ? starterConfig(file, source, starter[file]) : source);
  }
  output('src/data/photos.json', '[]\n');
  for (const folder of ['src/content/posts', 'src/content/moments', 'assets/gallery-originals']) {
    output(folder + '/.gitkeep', '');
  }

  const pkg = JSON.parse(read(root, 'package.json'));
  for (const key of maintainerCommands) delete pkg.scripts[key];
  output('package.json', json(pkg));
  output(manifestName, json(baseline));
  output(
    'README.md',
    read(root, 'README.md').toString()
      .replace(/<!-- github-template -->[\s\S]*?<!-- \/github-template -->\s*/, '')
      .replace(/<!-- maintainer -->[\s\S]*?<!-- \/maintainer -->\s*/, ''),
  );
}

// Resolve literals once when building the installer. Its --no-install path must
// work without TypeScript, and changing a title must preserve env() overrides.
export function initialFields(root) {
  const file = join(root, 'src/config.ts');
  const source = parse(file, readFileSync(file, 'utf8'));
  const fields = {
    title: configValue(source, 'siteConfig', 'title')?.arguments?.[1],
    name: configValue(source, 'authorConfig', 'name'),
    bio: configValue(source, 'authorConfig', 'bio'),
    hue: configValue(source, 'themeConfig', 'accentHue'),
    since: configValue(source, 'siteConfig', 'since'),
    year: configValue(source, 'footerConfig', 'startYear'),
  };
  return Object.entries(fields).map(([key, node]) => {
    if (!node) throw Error('无法初始化 ' + key);
    return [key, node.getStart(source), node.end];
  }).sort((a, b) => b[1] - a[1]);
}

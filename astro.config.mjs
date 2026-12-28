import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';
import { readBuildEnv, resolveSite } from './scripts/site-settings.mjs';
import { sitemapEnabled } from './scripts/config-source.mjs';
import { dateErrors, postRouteErrors, scanMoments, scanPosts } from './scripts/content-ids.mjs';
import sitePaths from './scripts/remark-site-paths.mjs';
import diagrams from './src/lib/diagrams.mjs';
import math from './scripts/remark-math-usage.mjs';
import articleWidgets, { taskLabels } from './scripts/remark-article-widgets.mjs';
import { buildSearchIndex } from './scripts/search-index.mjs';

const cfgText = readFileSync(new URL('./src/config.ts', import.meta.url), 'utf8');
const mode = process.env.BLOG_BUILD_MODE ?? process.env.NODE_ENV ?? 'development';
const site = resolveSite(readBuildEnv(mode).SITE_URL);
const posts = [...scanPosts()];
const hidden = new Set(posts.filter(({ data }) => data?.hidden).map(({ id }) => `${site.base.replace(/\/$/, '')}/posts/${id}`));
const publish = mode === 'production' && site.configured && process.env.BLOG_LOCAL_PREVIEW !== '1';
const sitemapOn = publish && sitemapEnabled(cfgText);

export default defineConfig({
  site: site.origin,
  base: site.base,
  server: ({ command }) => (command === 'dev' ? { port: 4331 } : {}),
  integrations: [
    react(),
    mdx(),
    ...(sitemapOn ? [sitemap({ filter: (page) => !hidden.has(decodeURI(new URL(page).pathname).replace(/\/$/, '')) })] : []),
    {
      name: 'monstecho-deploy-settings',
      hooks: {
        'astro:build:start': () => {
          const problems = [...postRouteErrors(posts), ...dateErrors(posts), ...dateErrors(scanMoments(), true)];
          if (problems.length) throw new Error(problems.join('\n'));
          if (process.env.BLOG_LOCAL_PREVIEW !== '1') resolveSite(site.configured ? site.url : undefined, { required: true });
        },
        'astro:build:done': ({ dir }) => buildSearchIndex(dir),
      },
    },
  ],
  vite: { plugins: [tailwindcss()], define: { __BLOG_PUBLISH__: JSON.stringify(publish) } },
  markdown: {
    processor: satteri({
      features: { directive: true, math: true },
      mdastPlugins: [sitePaths({ base: site.base }), articleWidgets({ base: site.base })],
      hastPlugins: [math(), diagrams(), taskLabels()],
    }),
    shikiConfig: {
      themes: { light: 'vitesse-light', dark: 'vitesse-dark' },
      defaultColor: false,
      wrap: false,
      langAlias: { C: 'c', 'C++': 'cpp', 'c++': 'cpp' },
    },
  },
  // 开发工具栏会盖住底部居中的控制条，关掉更清爽
  devToolbar: { enabled: false },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
});

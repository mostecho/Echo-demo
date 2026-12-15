import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import remarkDirective from 'remark-directive';
import rehypeKatex from 'rehype-katex';
import { readFileSync } from 'node:fs';
import { readBuildEnv, resolveSite } from './scripts/site-settings.mjs';
import { scanPosts } from './scripts/content-ids.mjs';
import remarkSitePaths from './scripts/remark-site-paths.mjs';
import remarkMathUsage from './scripts/remark-math-usage.mjs';
import remarkArticleWidgets from './scripts/remark-article-widgets.mjs';
import { buildSearchIndex } from './scripts/search-index.mjs';

const cfgText = readFileSync(new URL('./src/config.ts', import.meta.url), 'utf8');
const mode = process.env.BLOG_BUILD_MODE ?? process.env.NODE_ENV ?? 'development';
const site = resolveSite(readBuildEnv(mode).SITE_URL);
const hidden = new Set([...scanPosts()].filter(({ data }) => data?.hidden).map(({ id }) => `${site.base.replace(/\/$/, '')}/posts/${id}`));
const publish = site.configured && process.env.BLOG_LOCAL_PREVIEW !== '1';
const sitemapOn = publish && !/sitemap:\s*\{\s*enable:\s*false/.test(cfgText);

export default defineConfig({
  site: site.origin,
  base: site.base,
  integrations: [
    react(),
    mdx(),
    ...(sitemapOn ? [sitemap({ filter: (page) => !hidden.has(decodeURI(new URL(page).pathname).replace(/\/$/, '')) })] : []),
    {
      name: 'monstecho-deploy-settings',
      hooks: {
        'astro:build:start': () => {
          if (process.env.BLOG_LOCAL_PREVIEW !== '1') resolveSite(site.configured ? site.url : undefined, { required: true });
        },
        'astro:build:done': ({ dir }) => buildSearchIndex(dir),
      },
    },
  ],
  vite: { plugins: [tailwindcss()], define: { __BLOG_PUBLISH__: JSON.stringify(publish) } },
  markdown: {
    processor: unified({
      remarkPlugins: [
        remarkDirective,
        remarkMath,
        remarkMathUsage,
        [remarkSitePaths, { base: site.base }],
        [remarkArticleWidgets, { base: site.base }],
      ],
      rehypePlugins: [rehypeKatex],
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

import { postPath, siteHome } from '../lib/paths';
import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { siteDescription } from '../lib/config-defaults';
import { seoConfig, siteConfig } from '../config';
import { getListedPosts } from '../lib/posts';

export async function GET(context: APIContext) {
  const posts = seoConfig.rss.enable ? (await getListedPosts()).slice(0, seoConfig.rss.limit) : [];
  return rss({
    title: siteConfig.title,
    description: siteDescription,
    site: siteHome(context.site),
    items: posts.map((p) => ({
      title: p.data.title,
      // 加密文章不在订阅里泄露摘要
      description: p.data.encrypted ? '这篇文章已加密。' : p.data.description,
      pubDate: p.data.date,
      link: new URL(postPath(p.id), context.site ?? siteConfig.url).href,
      categories: [p.data.category, ...p.data.tags],
    })),
    customData: `<language>${siteConfig.lang}</language>`,
  });
}

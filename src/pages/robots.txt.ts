import type { APIContext } from 'astro';
import { seoConfig, siteConfig } from '../config';
import { sitePath } from '../lib/paths';

/** robots.txt：由 src/config.ts 的 seoConfig 控制 */
export function GET(context: APIContext) {
  const site = context.site ?? new URL(siteConfig.url);
  const r = seoConfig.robots;
  const enabled = __BLOG_PUBLISH__ && r.enable;
  const lines = enabled
    ? ['User-agent: *', ...(r.disallow.length ? r.disallow.map((p) => `Disallow: ${sitePath(p)}`) : [`Allow: ${sitePath('/')}`])]
    : ['User-agent: *', 'Disallow: /'];
  if (enabled && seoConfig.sitemap.enable) lines.push('', `Sitemap: ${new URL(sitePath('/sitemap-index.xml'), site).href}`);
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

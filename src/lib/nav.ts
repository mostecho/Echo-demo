import { FEATURE_KEYS, authorConfig, navConfig, pagesConfig, seoConfig, type IconKey, type NavChild, type PageKey } from '../config';
import { linkPath, visibleLink } from './link-visibility';
import { getListedPosts } from './posts';

export interface NavNode {
  label: string;
  icon: IconKey;
  href?: string;
  children?: NavChild[];
}

const disabled = new Set(
  (Object.keys(pagesConfig) as PageKey[]).filter(key => !pagesConfig[key].enable).map(key => '/' + key),
);
if (!seoConfig.rss.enable) disabled.add('/rss.xml');
if (!__BLOG_PUBLISH__ || !seoConfig.sitemap.enable) disabled.add('/sitemap-index.xml');

export const linkEnabled = (href: string) => visibleLink(href, disabled);

/** 合并配置里的菜单与已开启的特色页面，并裁掉指向已关闭页面的入口 */
export function buildNav(): NavNode[] {
  const menu: NavNode[] = [];
  // An explicit opt-out also applies to links inside a disabled group.
  const listed = new Set<string>();
  for (const item of navConfig.menu) {
    if (item.href) listed.add(linkPath(item.href));
    for (const child of item.children ?? []) listed.add(linkPath(child.href));
  }
  for (const { enable, ...item } of navConfig.menu) {
    if (enable === false) continue;
    if (item.children) {
      const children = item.children.filter((c) => linkEnabled(c.href));
      if (!children.length) continue;
      menu.push({ ...item, href: item.href && linkEnabled(item.href) ? item.href : undefined, children });
    } else if (item.href && linkEnabled(item.href)) {
      menu.push(item);
    }
  }

  const features = FEATURE_KEYS.filter((k) => pagesConfig[k].enable && !listed.has(`/${k}`)).map((k) => ({
    label: pagesConfig[k].title,
    href: `/${k}`,
    icon: pagesConfig[k].icon,
  }));
  if (features.length) menu.push({ label: navConfig.featureGroup.label, icon: navConfig.featureGroup.icon, children: features });
  return menu;
}

export const profileSocial = () => authorConfig.social.filter((s) => linkEnabled(s.href));
export const railSocial = () => profileSocial().filter((s) => s.rail);

/** 随机文章：不含隐藏文章，且 Front Matter 里 random 不为 false */
export async function randomSlugs(): Promise<string[]> {
  return (await getListedPosts()).filter((p) => p.data.random).map((p) => p.id);
}

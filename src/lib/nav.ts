import { FEATURE_KEYS, authorConfig, navConfig, pagesConfig, seoConfig, type IconKey, type NavChild, type PageKey } from '../config';
import { getListedPosts } from './posts';

export interface NavNode {
  label: string;
  icon: IconKey;
  href?: string;
  children?: NavChild[];
}

const norm = (h: string) => (h.replace(/\/$/, '') || '/');

/** 已关闭的内置页面与特色页面，对应的菜单入口会被裁掉 */
function disabledPaths(): Set<string> {
  return new Set((Object.keys(pagesConfig) as PageKey[]).filter((k) => !pagesConfig[k].enable).map((k) => `/${k}`));
}

/** 合并配置里的菜单与已开启的特色页面，并裁掉指向已关闭页面的入口 */
export function buildNav(): NavNode[] {
  const off = disabledPaths();
  const ok = (href?: string) => !href || !off.has(norm(href));

  const menu: NavNode[] = [];
  for (const { enable, ...item } of navConfig.menu) {
    if (enable === false) continue;
    if (item.children) {
      const children = item.children.filter((c) => ok(c.href));
      if (!children.length) continue;
      menu.push({ ...item, children });
    } else if (ok(item.href)) {
      menu.push(item);
    }
  }

  const listed = new Set(menu.flatMap((m) => [m.href, ...(m.children?.map((c) => c.href) ?? [])]).filter(Boolean).map((h) => norm(h!)));
  const features = FEATURE_KEYS.filter((k) => pagesConfig[k].enable && !listed.has(`/${k}`)).map((k) => ({
    label: pagesConfig[k].title,
    href: `/${k}`,
    icon: pagesConfig[k].icon,
  }));
  if (features.length) menu.push({ label: navConfig.featureGroup.label, icon: navConfig.featureGroup.icon, children: features });
  return menu;
}

export const profileSocial = () => authorConfig.social.filter((s) => seoConfig.rss.enable || s.href !== '/rss.xml');
export const railSocial = () => profileSocial().filter((s) => s.rail);

/** 随机文章：不含隐藏文章，且 Front Matter 里 random 不为 false */
export async function randomSlugs(): Promise<string[]> {
  return (await getListedPosts()).filter((p) => p.data.random).map((p) => p.id);
}

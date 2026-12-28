// Read site-wide fallbacks in one place. Keep user files unchanged on upgrades.
import {
  articleConfig,
  authorConfig,
  errorPageConfig,
  pagesConfig,
  searchConfig,
  siteConfig,
} from '../config';

export const siteDescription = siteConfig.description.trim() || authorConfig.bio.trim() || siteConfig.subtitle.trim() || siteConfig.title;
export const aboutIntro = pagesConfig.about.intro || authorConfig.bio;
export const aboutMotto = authorConfig.motto || siteConfig.subtitle;

// Older sites can omit new fields. Explicit zeroes still take precedence.
function withDefaults<T extends object, U extends object>(defaults: T, options: U) {
  return { ...defaults, ...options };
}

export const search = withDefaults({ initialLimit: 6, timeoutSeconds: 12 }, searchConfig);
export const sidebar = withDefaults({ recentTitle: '最近更新', tocDepth: 3 }, articleConfig.sidebar);
export const notFound = withDefaults({ recentTitle: '最近发布', recentLimit: 3 }, errorPageConfig);
export const categories = withDefaults({ compactAfter: 6, featuredLimit: 3 }, pagesConfig.categories);
export const tags = withDefaults({ featuredLimit: 8 }, pagesConfig.tags);

// Only pass settings used by the browser to the navigation island.
export const searchPanel = {
  enable: search.enable,
  hotkey: search.hotkey,
  limit: search.limit,
  initialLimit: search.initialLimit,
  timeoutSeconds: search.timeoutSeconds,
  provider: search.provider,
  algolia: search.enable && search.provider === 'algolia' ? search.algolia : undefined,
};

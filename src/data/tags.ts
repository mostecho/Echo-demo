import type { IconKey } from '../config';

/** /tags 页的设置与内容。enable: false 时不生成页面。 */
export const tagsConfig = {
  enable: true,
  title: '标签',
  description: '按关键词浏览文章，字号随文章数变化。',
  icon: 'tag' as IconKey,
  /** 文章数少于这个值的标签不显示。例：2 */
  minCount: 1,
  /** 热度排序下强调的标签数量，0 不强调。 */
  featuredLimit: 8,
  /** 最多显示几个标签，0 为不限 */
  limit: 0,
};

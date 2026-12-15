import type { IconKey } from '../config';

/** /posts 页的设置与内容。enable: false 时不生成页面。 */
export const postsConfig = {
  enable: true,
  title: '文章',
  description: '站内所有文章，可按分类筛选，也可以切换成列表。',
  icon: 'layers' as IconKey,
  /** 默认视图：'grid' 海报墙 | 'list' 列表。读者的选择会保存在浏览器里 */
  defaultView: 'grid' as 'grid' | 'list',
};

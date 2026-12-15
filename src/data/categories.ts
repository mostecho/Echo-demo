import type { IconKey } from '../config';

/** /categories 页的设置与内容。enable: false 时不生成页面。 */
export const categoriesConfig = {
  enable: true,
  title: '分类',
  description: '按主题浏览文章。',
  icon: 'folder' as IconKey,
  /** 每个分类卡片里最多列出几篇最新文章 */
  previewLimit: 3,
};

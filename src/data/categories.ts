import type { IconKey } from '../config';

/** /categories 页的设置与内容。enable: false 时不生成页面。 */
export const categoriesConfig = {
  enable: true,
  title: '分类',
  description: '按主题浏览文章。',
  icon: 'folder' as IconKey,
  /** 每个分类卡片里最多列出几篇最新文章 */
  previewLimit: 3,
  /** 分类数超过此值时显示搜索并切换为紧凑目录。0 表示始终紧凑。 */
  compactAfter: 6,
  /** 紧凑目录保留的大卡片数量，0 全部使用小卡片。 */
  featuredLimit: 3,
};

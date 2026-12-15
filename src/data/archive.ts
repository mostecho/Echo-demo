import type { IconKey } from '../config';

/** /archive 页的设置与内容。enable: false 时不生成页面。 */
export const archiveConfig = {
  enable: true,
  title: '归档',
  description: '按时间浏览全部文章。',
  icon: 'archive' as IconKey,
  /** 顶部的文章数 / 字数 / 分类 / 标签统计 */
  stats: true,
};

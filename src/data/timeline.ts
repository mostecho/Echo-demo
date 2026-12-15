import type { IconKey } from '../config';

/** /timeline 页的设置与内容。enable: false 时不生成页面。 */
export const timelineConfig = { enable: true, title: '时间轴', description: '一路上值得记住的节点。', icon: 'flag' as IconKey };

export interface TimelineEvent {
  date: string;
  title: string;
  desc?: string;
  tag?: string;
}

/** 日期填写 YYYY、YYYY-MM 或 YYYY-MM-DD，页面自动按时间倒序排列。 */
export const TIMELINE: TimelineEvent[] = [
  { date: '2026-03-15', title: '整理旅行手记', desc: '把散落的笔记装订成册。', tag: '生活' },
  { date: '2025-11', title: '开始拍照', desc: '记录每天走过的路。' },
  { date: '2025-04-01', title: '第一篇博客', tag: '写作' },
];

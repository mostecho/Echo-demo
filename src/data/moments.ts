import type { IconKey } from '../config';
import { env } from '../lib/env';

/** /moments 页的设置与内容。enable: false 时不生成页面。 */
export const momentsConfig = {
  enable: true,
  title: '说说',
  music: {
    /** Meting 兼容接口，解析网易云单曲。可用自己的接口替换，保留 :id 占位符。 */
    api: env('PUBLIC_METING_API', 'https://api.injahow.cn/meting/?server=netease&type=song&id=:id'),
  },
  description: '碎片化的日常记录。',
  icon: 'sparkles' as IconKey,
  /** 按时间顺序排列，最多几列。窄屏一列，平板最多两列 */
  columns: 3 as 1 | 2 | 3,
  /** 启用评论服务后显示逐条回复，可在单条说说里用 comment: false 关闭 */
  replies: {
    enable: true,
    /** Twikoo 可批量显示回复数。关闭后仍可回复，进入说说页时少一次请求 */
    count: true,
  },
};

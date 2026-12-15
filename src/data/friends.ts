import type { IconKey } from '../config';

/** /friends 页的设置与内容。enable: false 时不生成页面。 */
export const friendsConfig = {
  enable: true,
  title: '友链',
  description: '认识的、欣赏的、常去逛的站点。',
  icon: 'link' as IconKey,
  /** 每次构建随机排列友链 */
  shuffle: false,
  /** 页面底部的「交换友链」说明卡片，会列出本站的名称、简介和地址 */
  apply: { enable: false, title: '交换友链', text: '欢迎在下方评论区留下你的站点信息，格式如下。' },
  /** 页面底部显示评论区 */
  comment: true,
};

export interface Friend {
  name: string;
  desc: string;
  url: string;
  /** 头像地址，留空则显示首字母 */
  avatar?: string;
  /** 分组名，同组的友链排在一起，不填归入「友链」 */
  group?: string;
}

export const FRIENDS: Friend[] = [
  { name: 'Astro', desc: '静态站点框架', url: 'https://astro.build/', group: '开源社区' },
  { name: 'React', desc: '构建交互界面', url: 'https://react.dev/', group: '开源社区' },
  { name: 'TypeScript', desc: '为 JavaScript 添加类型', url: 'https://www.typescriptlang.org/', group: '开源社区' },
];

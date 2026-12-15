import type { IconKey } from '../config';

/** /tools 页的设置与内容。enable: false 时不生成页面。 */
export const toolsConfig = { enable: true, title: '工具', description: '常用、好用、值得收藏的工具与站点。', icon: 'wrench' as IconKey };

export interface Tool {
  name: string;
  url: string;
  desc?: string;
  /** 站点图标，留空则显示首字 */
  avatar?: string;
}
export interface ToolGroup {
  title: string;
  desc?: string;
  items: Tool[];
}

export const TOOLS: ToolGroup[] = [
  { title: '开发与设计', items: [
    { name: 'MDN', desc: '查阅 Web 开发文档', url: 'https://developer.mozilla.org/zh-CN/' },
    { name: 'Can I use', desc: '浏览器兼容性查询', url: 'https://caniuse.com/' },
    { name: 'Lucide', desc: '挑选界面图标', url: 'https://lucide.dev/' },
    { name: 'Squoosh', desc: '在浏览器中压缩图片', url: 'https://squoosh.app/' },
  ] },
];

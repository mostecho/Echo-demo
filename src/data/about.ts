import type { IconKey } from '../config';
import type { Personality } from '../lib/personality';

interface AboutConfig {
  enable: boolean;
  title: string;
  description: string;
  icon: IconKey;
  comment: boolean;
  intro: string;
  tags: string[];
  skills: string[];
  /** 只填 type 即可匹配人物图、名称、颜色和详情链接。 */
  personality?: Personality | null;
  cards?: {
    title: string;
    label?: string;
    text?: string;
    icon?: IconKey;
    cover?: string;
    href?: string;
    wide?: boolean;
  }[];
  experienceTitle?: string;
  experiences?: { period: string; title: string; detail?: string; href?: string; icon?: IconKey }[];
  anime?: { name: string; cover: string; url?: string }[];
  games?: { name: string; note?: string; cover?: string }[];
  milestone: { title: string; start: string; end: string } | null;
  story: string;
}

/** /about 页的设置与内容。enable: false 时不生成页面。 */
export const aboutConfig: AboutConfig = {
  enable: true,
  title: '关于',
  description: '从一张明信片开始。',
  icon: 'user',
  comment: false,
  intro: '', // 留空时使用 src/config.ts 中的作者简介
  tags: ['独立开发', '周末远足', '收集唱片'],
  skills: ['Astro', 'TypeScript', 'HTML & CSS', 'Git', 'Markdown', 'Node.js'],
  personality: { type: 'INFP', description: '喜欢安静地观察，再把发现的细节写下来。' },
  experienceTitle: '沿途手记',
  experiences: [
    {
      period: '2026.12', title: '在岛上，错过一次快门', icon: 'compass',
      detail: '搭末班车到海边，把没拍到的白帆画在明信片上。', href: '/posts/island/',
    },
    {
      period: '2026.11', title: '星期天，把唱片翻个面', icon: 'headphones',
      detail: '从头听到尾，终于记住了最喜欢的那首歌的前奏。', href: '/posts/vinyl/',
    },
    {
      period: '2026.11', title: '开始写三行日记', icon: 'book',
      detail: '每天留一行给明天。那天写的是去买面包。', href: '/posts/pocket/',
    },
  ],
  cards: [
    { title: '海岸与山野', label: '镜头里', icon: 'images', cover: '/demo/coast.webp' },
    { title: '给自己写点小工具', label: '最近的兴趣', icon: 'code' },
    { title: '一张旧唱片', label: '在听', icon: 'headphones', cover: '/demo/night.webp' },
  ],
  anime: [
    { name: '葬送的芙莉莲', cover: 'https://bu.dusays.com/2025/09/03/68b7c949b7b9e.webp', url: 'https://www.bilibili.com/bangumi/media/md21087073' },
    { name: 'Re：从零开始的异世界生活 新编集版', cover: 'https://bu.dusays.com/2025/09/03/68b7c94edc9a1.webp', url: 'https://www.bilibili.com/bangumi/media/md28224394' },
    { name: 'Re：从零开始的异世界生活 第二季 前半', cover: 'https://bu.dusays.com/2025/09/03/68b7c98a6b71b.webp', url: 'https://www.bilibili.com/bangumi/media/md28229233' },
    { name: 'Re：从零开始的异世界生活 第二季 后半', cover: 'https://bu.dusays.com/2025/09/03/68b7c9b3c1721.webp', url: 'https://www.bilibili.com/bangumi/media/md28232073' },
    { name: '紫罗兰永恒花园', cover: 'https://bu.dusays.com/2025/06/21/6856916db844d.webp', url: 'https://www.bilibili.com/bangumi/media/md8892' },
  ],
  games: [
    { name: 'Counter-Strike 2', note: '周末和朋友组队', cover: 'https://bu.dusays.com/2025/09/02/68b6ab0e561ba.webp' },
    { name: 'Minecraft', note: '在海边盖一座小屋', cover: 'https://bu.dusays.com/2025/09/02/68b6aba1c0c1f.jpg' },
  ],
  milestone: { title: '十年之约', start: '2025-04-01', end: '2035-04-01' },
  story: `## 为什么建站

有一年旅行回来，我在背包里翻出一张没有寄出的明信片。背面只写了两句，读完却能想起当天风的方向。我想给日常也留一点这样的位置。`,
};

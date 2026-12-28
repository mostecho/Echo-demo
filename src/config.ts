/**
 * ============================================================================
 *  主题公共配置：站点、作者、外观、导航、服务与页脚
 * ============================================================================
 *
 * 【最常改的 6 个地方】
 *   1. siteConfig     站点名、副标题、简介、站点地址、建站日期
 *   2. authorConfig   你的名字、头像、简介、社交链接
 *   3. navConfig      左侧导航栏的菜单
 *   4. src/data/      每个页面的配置与内容（文件名对应页面）
 *   5. commentConfig  评论系统（默认关闭，选择服务并填写参数后启用）
 *   6. analyticsConfig 访问统计（不蒜子、Umami、Google、百度等）
 *
 * 【写法约定】
 *   - 每一项的注释里，「例：」后面是可以直接照抄的写法，「默认：」是不写时的行为。
 *   - 数组是整体替换：改菜单、社交链接时，请把要保留的条目全部写出来。
 *   - 服务地址、统计 ID 这类不想提交进仓库的值，用 env('变量名', '默认值')：
 *     先读环境变量 / .env 文件，没有再用第二个参数。变量清单见 .env.example。
 *   - 想改样式，写到 src/styles/custom.css，升级主题时不会冲突。
 *   - 页面配置与内容在 src/data/ 的同名文件里，文章与说说正文在 src/content/。
 *
 * 【改完要重启吗】
 *   开发服务器（npm run dev）会自动刷新；.env 文件改动后需要重启一次。
 */

import { postsConfig } from './data/posts';
import { archiveConfig } from './data/archive';
import { categoriesConfig } from './data/categories';
import { tagsConfig } from './data/tags';
import { seriesConfig } from './data/series';
import { momentsConfig } from './data/moments';
import { friendsConfig } from './data/friends';
import { aboutConfig } from './data/about';
import { guestbookConfig } from './data/guestbook';
import { galleryConfig } from './data/gallery';
import { toolsConfig } from './data/tools';
import { timelineConfig } from './data/timeline';

/* ============================================================================
 * 类型与工具（一般不需要改）
 * ========================================================================== */

/** 图标名，对应 src/components/react/Icon.tsx。菜单、社交链接、页面的 icon 字段都从这里选 */
export type IconKey =
  | 'home' | 'archive' | 'folder' | 'tag' | 'search' | 'user' | 'sparkles' | 'link' | 'message' | 'mail' | 'rss'
  | 'github' | 'x' | 'sun' | 'moon' | 'more' | 'close' | 'pin' | 'clock' | 'text' | 'hash' | 'layers' | 'calendar'
  | 'copy' | 'check' | 'lamp' | 'command' | 'enter' | 'arrowUpRight' | 'arrowLeft' | 'arrowRight' | 'chevronsLeft' | 'chevronsRight' | 'shuffle'
  | 'images' | 'bookmark' | 'film' | 'wrench' | 'chart' | 'headphones' | 'menu' | 'flag' | 'compass' | 'palette'
  | 'gift' | 'star' | 'play' | 'pause' | 'globe' | 'book' | 'rocket' | 'skipBack' | 'skipForward'
  | 'code' | 'heart' | 'share' | 'arrowUp' | 'eye' | 'users' | 'cpu' | 'trophy' | 'megaphone' | 'sliders' | 'quote' | 'coffee';

export interface SocialLink {
  /** 悬停时显示的名字 */
  name: string;
  /** 链接。邮箱写 mailto:you@example.com，站内链接以 / 开头 */
  href: string;
  icon?: IconKey;
  /** true 时同时显示在左侧导航栏底部（不写则只出现在首页卡片和关于页） */
  rail?: boolean;
}

export interface NavChild {
  label: string;
  href: string;
  icon?: IconKey;
}

export interface NavItem {
  label: string;
  /** 内部链接以 / 开头；外部链接写完整地址。有 children 时可以不写 */
  href?: string;
  icon: IconKey;
  /** 有 children 时，鼠标悬停会展开子菜单 */
  children?: NavChild[];
  /** 设为 false 隐藏这一项，不用删掉 */
  enable?: boolean;
}

import { siteHome } from './lib/paths';
import { commentProblems, commentSettings } from './lib/comment-settings.mjs';

import { env } from './lib/env';

/* ============================================================================
 * 1. 站点与个人信息
 * ========================================================================== */
export const siteConfig = {
  /** 发布地址，含子路径。使用 GitHub Pages 自动部署时留空。 */
  publicUrl: '',
  /** 站点名：浏览器标签页、首页大标题、RSS 标题。例：'我的博客' */
  title: env('PUBLIC_BLOG_TITLE', 'Echo'),
  /** 副标题：首页个人卡片和标签页标题里使用。例：'写代码，也写点别的' */
  subtitle: '文章、组件与个性配置演示。',
  /** 站点简介：搜索引擎结果和分享卡片里显示，建议 50-120 字 */
  description: 'Echo 博客主题演示站。阅读建站手记，试用文章组件，看看照片与日常记录。',
  /**
   * 由 Astro 根据部署地址生成，供 RSS、Sitemap 和分享链接使用。
   */
  url: siteHome().href,
  /** 页面语言，写进 <html lang>。例：'zh-CN' / 'en' */
  lang: 'zh-CN',
  /** 建站日期（YYYY-MM-DD），页脚的「已运行 N 天」从这天算起 */
  since: '2025-04-01',
  /** 浏览器标签页图标，放在 public/ 下。例：'/favicon.svg' */
  favicon: '/favicon.svg',
};

export const authorConfig = {
  /** 你的名字：首页大标题、文章右栏、说说、关于页 */
  name: '南屿',
  /**
   * 头像：首页卡片、说说、关于页和文章右栏使用。导航图标留空时也使用头像。
   * 本地图片放进 public/，例：'/images/avatar.webp'；也可以写完整图片地址。留空则显示名字首字
   */
  avatar: '/demo/avatar.webp',
  /** 首页个人卡片里的简介，建议两行以内 */
  bio: '喜欢做小网站、收集配色，偶尔背着相机去看海。',
  /** 首页技术栈或状态胶囊。建议 3 个短词，留空数组可隐藏。 */
  techStack: ['Astro', 'CSS', '摄影'],
  /** 所在地，可供自定义组件使用。例：'中国，重庆' */
  location: '',
  /** 座右铭，关于页和文章作者卡共用 */
  motto: '写代码，也记下路上的风景。',
  /**
   * 社交链接显示在首页和关于页，文章作者卡使用前三个可见链接。rail: true 也显示在导航栏。
   * 例：{ name: '个人主页', href: 'https://example.com/', icon: 'globe', rail: true }
   * 链接可使用任意平台的网址、mailto: 或 tel:，图标从 IconKey 选择，留空时用链接图标。
   * 图标可选值见上面的 IconKey。
   */
  social: [
    { name: 'Echo 使用文档', href: 'https://mostecho.github.io/Echo-docs/', icon: 'book', rail: true },
    { name: 'GitHub', href: 'https://github.com/mostecho/Echo-demo', icon: 'github' },
    { name: 'RSS', href: '/rss.xml', icon: 'rss', rail: true },
  ] as SocialLink[],
};

/* ============================================================================
 * 2. 外观
 * ========================================================================== */
export const themeConfig = {
  /**
   * 主色色相（0-360）：换一个数字，整套配色跟着变。读者也可以在「外观设置」里自己拖动。
   * 例：32 朱砂橙红 / 188 青 / 225 蓝 / 146 苔绿 / 352 玫红 / 280 紫
   */
  accentHue: 32,
  /** 默认明暗：'dark' 深色 | 'light' 浅色 | 'system' 跟随系统。读者手动切换后以读者的选择为准 */
  defaultTheme: (['dark', 'light', 'system'] as const).find((mode) => mode === env('PUBLIC_BLOG_THEME')) ?? 'system',
  /** 背景极光：几团缓慢漂移的色彩光晕 */
  aurora: {
    /** false 则只剩纯色背景，省电 */
    enable: true,
    /** 亮度 0-1.5，调低更安静。例：0.7 */
    intensity: 1,
  },
  /** 阻尼滚动（Lenis）。系统开启「减少动态效果」时自动关闭 */
  smoothScroll: true,
  /** 动态效果：'on' 开启，'off' 关闭。读者可在外观面板切换。 */
  motion: 'on' as 'off' | 'on',
  /** 站内切换保留导航栏，文章卡片弹性展开，其他页面淡入。关闭后使用整页跳转 */
  viewTransitions: true,
  /** 点击正文和说说里的图片时打开灯箱 */
  imageLightbox: true,
  /** 字体。留空使用系统字体栈 */
  font: {
    /** 正文字号，单位 rem。例：1.0625（约 17px） */
    proseSize: 1.0625,
    /** 正文字体。例：'"LXGW WenKai", system-ui, sans-serif'（需要自己引入字体文件） */
    sans: '',
    /** 标题字体。留空时沿用正文字体 */
    heading: '',
    /** 代码字体。例：'"JetBrains Mono", monospace' */
    mono: '',
  },
};

/**
 * 读者的「外观设置」面板（导航栏里的滑块图标）：读者可以拖动主色、开关背景极光，
 * 选择只保存在读者自己的浏览器里。所有设置项都关闭时，导航栏里会隐藏这个入口。
 */
export const displayConfig = {
  /** 总开关 */
  enable: true,
  /** 主色色相滑条 */
  accentHue: true,
  /** 背景极光开关 */
  aurora: true,
  /** 简体中文、繁體中文、English */
  language: true,
};

/** 站点公告：显示在页面顶部的一条提示条，读者关闭后不再出现。默认关闭 */
export const announcementConfig = {
  enable: false,
  /** 改这个 id，已经关闭过的读者会重新看到公告 */
  id: 'welcome',
  text: '欢迎来到我的博客。',
  /** 可选：点击跳转的链接，例：'/posts/hello/'。留空则不显示链接 */
  link: '',
  linkText: '了解更多',
  /** 是否允许读者关闭 */
  dismissible: true,
};

/** 右下角悬浮按钮（手机上自动避开底部，图库等沉浸式页面不显示） */
export const fabConfig = {
  enable: true,
  /** 返回顶部：滚动超过一屏后出现 */
  top: true,
  /** 文章页：跳到评论区（评论未启用或本篇关闭评论时自动不显示） */
  comment: true,
};

/* ============================================================================
 * 3. 导航（桌面端是左侧导航栏，手机上是顶部菜单）
 * ========================================================================== */
export const navConfig = {
  /**
   * 菜单项，从上到下依次排列。指向已关闭页面的入口会自动隐藏，不需要手动删除。
   *
   * 例 1，普通入口：  { label: '首页', href: '/', icon: 'home' }
   * 例 2，悬停展开的子菜单：
   *       { label: '文章', icon: 'layers', children: [
   *           { label: '归档', href: '/archive', icon: 'archive' },
   *           { label: '标签', href: '/tags', icon: 'tag' },
   *       ] }
   * 例 3，外链：      { label: '博客', href: 'https://example.com', icon: 'globe' }
   * 例 4，暂时隐藏：  { label: '友链', href: '/friends', icon: 'link', enable: false }
   */
  menu: [
    { label: '首页', href: '/', icon: 'home' },
    {
      label: '文章',
      icon: 'layers',
      children: [
        { label: '全部文章', href: '/posts', icon: 'layers' },
        { label: '归档', href: '/archive', icon: 'archive' },
        { label: '分类', href: '/categories', icon: 'folder' },
        { label: '标签', href: '/tags', icon: 'tag' },
        { label: '系列', href: '/series', icon: 'book' },
      ],
    },
    { label: '说说', href: '/moments', icon: 'sparkles' },
    { label: '友链', href: '/friends', icon: 'link' },
    {
      label: '关于',
      icon: 'user',
      children: [
        { label: '关于我', href: '/about', icon: 'user' },
        { label: '留言板', href: '/guestbook', icon: 'message' },
      ],
    },
  ] as NavItem[],

  /**
   * 导航栏顶部的小图。image 留空时使用 authorConfig.avatar；两者都没有时显示名字首字。
   * 例：{ image: '/logo.png' }（图片放进 public/）
   */
  logo: { image: '/demo/echo.svg' },

  /** 已开启的特色页面（图库、工具、时间轴）会自动归入这一个菜单组 */
  featureGroup: { label: '更多', icon: 'compass' as IconKey },

  /** 导航栏里的快捷按钮 */
  tools: {
    /** 搜索（Ctrl/⌘ + K 也可唤起） */
    search: true,
    /** 随机文章 */
    random: true,
    /** 明暗切换 */
    theme: true,
  },
};

/* ============================================================================
 * 4. 搜索
 * ========================================================================== */
export const searchConfig = {
  enable: true,
  /** local 开箱即用；pagefind 使用分片索引；algolia 需要先同步索引。 */
  provider: env('PUBLIC_SEARCH_PROVIDER', 'local') as 'local' | 'pagefind' | 'algolia',
  algolia: {
    appId: env('PUBLIC_ALGOLIA_APP_ID'),
    searchKey: env('PUBLIC_ALGOLIA_SEARCH_KEY'),
    indexName: env('PUBLIC_ALGOLIA_INDEX_NAME'),
  },
  /** Ctrl/⌘ + K 与 / 键唤起搜索 */
  hotkey: true,
  /** 每次最多显示几条结果 */
  limit: 8,
  /** 本地搜索的初始条数。0 不展示。 */
  initialLimit: 6,
  /** 请求超时秒数，范围 1–60。 */
  timeoutSeconds: 12,
  /** 每篇文章写入搜索索引的字数上限，文章很多时调小可以减小索引文件 */
  indexChars: 8000,
  /** 是否把说说也放进搜索 */
  moments: true,
};

/* ============================================================================
 * 6. 评论
 * ========================================================================== */
/** 文章、说说与留言板共用。这里只填写公开的前端参数。 */
export const commentDefaults = {
  provider: 'none',
  envId: '',
  region: '',
};

export const commentConfig = {
  ...commentSettings(env, commentDefaults),
  /** 滚动到评论区附近才加载 */
  lazy: true,
};

export function activeComment() {
  return commentConfig.provider === 'twikoo' && !commentProblems(commentConfig).length
    ? { cfg: commentConfig.twikoo }
    : null;
}

export const commentReady = () => activeComment() !== null;

/* ============================================================================
 * 7. 统计
 * ========================================================================== */
/**
 * 访问统计：想用哪个就把 enable 改成 true 并填 ID。关闭的服务，页面上没有任何相关脚本和请求。
 * ID 建议用 env() 写进 .env 或部署平台的环境变量（变量名见 .env.example）。
 */
export const analyticsConfig = {
  /** 不蒜子：站点访问、访客与单篇文章阅读量 */
  busuanzi: {
    enable: false,
    /** 支持 jsonpCallback 的不蒜子接口地址，例：'https://busuanzi.ibruce.info/busuanzi' */
    endpoint: 'https://busuanzi.ibruce.info/busuanzi',
    /** 页脚：总访问量 / 总访客数 */
    sitePv: true,
    siteUv: true,
    /** 文章头图：本篇阅读量 */
    pagePv: true,
  },
  /** Umami：自建或官方云服务。后台里复制 Website ID 和脚本地址 */
  umami: {
    enable: false,
    /** 官方云服务是 'https://cloud.umami.is/script.js'，自建则换成自己的域名 */
    src: env('PUBLIC_UMAMI_SRC', 'https://cloud.umami.is/script.js'),
    websiteId: env('PUBLIC_UMAMI_ID'),
  },
  /** Plausible。例：domain: 'example.com' */
  plausible: {
    enable: false,
    domain: env('PUBLIC_PLAUSIBLE_DOMAIN'),
    src: 'https://plausible.io/js/script.js',
  },
  /** Google Analytics 4。例：measurementId: 'G-XXXXXXXXXX' */
  ga4: {
    enable: false,
    measurementId: env('PUBLIC_GA4_ID'),
  },
  /** 百度统计：填脚本地址 hm.js? 后面的那串 ID */
  baidu: {
    enable: false,
    id: env('PUBLIC_BAIDU_ID'),
  },
  /** Microsoft Clarity（热力图、录屏） */
  clarity: {
    enable: false,
    id: env('PUBLIC_CLARITY_ID'),
  },
};

/* ============================================================================
 * 8. 页脚与 SEO
 * ========================================================================== */
export const footerConfig = {
  /** 版权起始年份，显示成「© 2025-2026」 */
  startYear: 2025,
  /** 显示「已运行 N 天」（起算日期是 siteConfig.since） */
  runtime: true,
  /** 页脚链接。例：{ name: '关于本站', href: '/about' } */
  links: [
    { name: 'RSS', href: '/rss.xml' },
    { name: 'Sitemap', href: '/sitemap-index.xml' },
  ] as { name: string; href: string }[],
  /** 备案信息。例：[{ name: '渝ICP备00000000号', href: 'https://beian.miit.gov.cn/' }] */
  beian: [] as { name: string; href: string }[],
  /** 自定义一行文字。例：'愿你每天都有好心情' */
  note: '',
  /** 页脚显示框架与主题署名。主题源码地址公开后可填入 href */
  poweredBy: true,
  theme: { name: 'Echo', href: '' },
  /** 主题代码的开源协议入口 */
  license: { name: 'Apache-2.0', href: 'https://www.apache.org/licenses/LICENSE-2.0' },
};

export const seoConfig = {
  /** 没有封面的页面分享时使用的默认图，站内路径或完整地址。例：'/og.png'。留空则不输出 og:image */
  defaultImage: '/demo/coast.webp',
  twitter: {
    /** 'summary' 小图 | 'summary_large_image' 大图 */
    card: 'summary_large_image' as 'summary' | 'summary_large_image',
    /** 你的 X 账号，例：'@monstecho'。可留空 */
    site: '',
  },
  /** 搜索引擎站点验证：把各平台给你的 content 值填进来，会输出对应的 meta 标签 */
  verification: {
    google: '',
    bing: '',
    /** 例：'codeva-xxxxxxxx' */
    baidu: '',
    yandex: '',
  },
  /** 输出结构化数据（WebSite、BlogPosting），帮助搜索引擎理解页面 */
  jsonLd: true,
  /** robots.txt。disallow 里写不希望被抓取的路径，例：['/guestbook'] */
  robots: { enable: true, disallow: [] as string[] },
  /** RSS 订阅（/rss.xml）。limit 是最多输出多少篇 */
  rss: { enable: true, limit: 30 },
  /** Sitemap：不包含隐藏文章，也不包含已关闭的页面 */
  sitemap: { enable: true },
};

/* ============================================================================
 * 9. 页面
 * ========================================================================== */
export interface PageBase {
  enable: boolean;
  title: string;
  description: string;
  icon: IconKey;
}

/** 页面注册表。具体设置与内容请编辑 src/data/ 下的同名文件。 */
export const pagesConfig = {
  posts: postsConfig,
  archive: archiveConfig,
  categories: categoriesConfig,
  tags: tagsConfig,
  series: seriesConfig,
  moments: momentsConfig,
  friends: friendsConfig,
  about: aboutConfig,
  guestbook: guestbookConfig,
  gallery: galleryConfig,
  tools: toolsConfig,
  timeline: timelineConfig,
};

export type PageKey = keyof typeof pagesConfig;

/** 特色页面：开启的会自动归入导航的「更多」分组（一般不需要改） */
export const FEATURE_KEYS: PageKey[] = ['gallery', 'tools', 'timeline'];

export { errorPageConfig } from './data/404';
export { homeConfig } from './data/home';
export { articleConfig } from './data/article';

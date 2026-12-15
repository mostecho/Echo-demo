---
title: 首页、文章侧栏与关于页个性配置
date: 2026-12-16
description: 带注释的配置例子，展示推荐阅读、人格卡和隐藏侧栏后的系列导航。
category: 功能演示
tags: [Echo, 教程, 功能演示]
series: Echo 功能演示
seriesOrder: 7
cover: /demo/night.webp
aside: false
---

这篇文章通过 `aside: false` 隐藏右侧栏，系列导航会放在正文下方。其他文章可以保留侧栏，按需配置推荐阅读。

## 首页作者卡

在 `src/config.ts` 修改作者字段。

```ts
// authorConfig 内
name: 'Echo',
avatar: '/demo/avatar.webp',
bio: '记录学习和生活。',
techStack: ['Astro', '摄影', '阅读'],
social: [
  { name: 'RSS', href: '/rss.xml', icon: 'rss', rail: true },
],
```

在 `src/data/home.ts` 控制显示区域。

```ts
// homeConfig 内
tiles: { profile: true, categories: true, tags: true },
postsPerPage: 12,
moments: { enable: true, limit: 5, interval: 6 },
```

效果可到[首页](/)查看，资料字段控制作者卡内容。

## 文章推荐阅读

在 `src/data/article.ts` 设置全站默认推荐。

```ts
sidebar: {
  author: true,
  info: true,
  featuredTitle: '推荐阅读',
  featured: ['features', 'markdown-demo', 'personalize'],
  recentLimit: 4,
},
```

单篇头部可覆盖数组。下面的配置已用在[提示与交互演示](/posts/blocks-demo/)中。

```yaml
sidebarPosts: [media-demo, charts-demo]
```

推荐顺序跟随数组。最近更新会排除本篇和推荐项，重复或找不到的 slug 自动跳过。

## 隐藏侧栏

本篇实际使用以下字段。滚动到正文之后，可以看到“Echo 功能演示”的系列阅读入口。

```yaml
aside: false
series: Echo 功能演示
seriesOrder: 7
```

只隐藏目录可写 `toc: false`。仅隐藏本篇推荐卡可写 `sidebarPosts: []`。

## 关于页人格卡

在 `src/data/about.ts` 的 `aboutConfig` 配置。

```ts
personality: {
  type: 'INFP', // 自动匹配人物图、名称、颜色和链接
  description: '喜欢观察和记录。',
},
skills: ['Astro', 'TypeScript', 'HTML & CSS', 'Git'],
cards: [
  { title: '最近拍的照片', label: '镜头里', cover: '/demo/coast.webp', href: '/gallery/' },
  { title: '正在学习 Astro', label: '近况', icon: 'code' },
],
```

查看[关于页](/about/)中的实际卡片。`HTML & CSS` 显示两枚技能图标，数组清空可隐藏对应区域，`personality: null` 隐藏人格卡。

## 添加自己的侧栏卡片

如果想放置近况、照片或个人链接，可以新建 Astro 组件，再插入文章页现有侧栏。完整可复制代码见 Echo 独立文档的“自定义侧栏”。

示例会在侧栏显示一张海岸照片、一段近况和“查看我的相册”链接。更换组件中的图片、文字和链接即可，地址用 `sitePath()` 自动兼容 GitHub Pages 仓库路径。

## 自定义时留意

- 站内图片从 `/` 开始，对应 `public/` 下文件。
- GitHub Pages 子路径由主题处理，配置中的常规路径保留站点根路径写法。
- 环境变量优先于默认值，线上修改后重新构建。
- 备份自己的内容、配置和 `custom.css` 后再更新主题。

完整配置见 Echo 独立文档的“自定义侧栏”和“关于页”。

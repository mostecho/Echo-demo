---
title: 给小站一个固定地址
date: 2026-12-04
description: 从本地预览到正式构建，记下最容易遗漏的三个检查点。
category: 工程
tags: [博客, 部署, 教程]
cover: /demo/night.webp
series: 建站手记
seriesOrder: 3
---

## 域名和子目录

本地做正式构建时，在项目根目录创建 `.env`，把 `your-account` 和 `notebook` 换成自己的账号和仓库名。使用独立域名时，填入完整的公开地址，包括部署子目录。

```dotenv
SITE_URL=https://your-account.github.io/notebook/
```

使用内置 GitHub Pages 工作流时，部署过程会自动读取站点地址。正式构建会拒绝 `example.com` 等示例域名。

## 检查内容

```bash
npm run doctor -- --production
npm run build
npm run preview
```

打开终端里的预览地址，依次检查一篇正文、一条说说与一个分类，再确认文章底部的分享链接里包含正确的子目录。

## 从已有博客搬过来

先挑一篇有图片和站内链接的文章试迁。整理成下面的结构，确认新页面和旧地址的跳转都可访问后再批量搬迁。

```text
src/content/posts/hello.md     → /posts/hello/
public/images/hello/lake.jpg   → 正文使用 /images/hello/lake.jpg
```

完整的字段转换、图片和旧链接示例见 [迁移博客](https://mostecho.github.io/Echo-docs/getting-started/migrate/)。

## 保存一份源码

把生成的 `dist/` 交给静态托管服务。另行备份写作目录、公开资源和主题配置，方便下一次更新。

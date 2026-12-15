---
title: 兼容字段演示
published: 2026-12-16
lastmod: 2026-12-16
description: 使用 published、categories、image、sticky 和 comments 的真实示例。
image: /demo/arcade.webp
categories: [功能演示, Astro]
tags: [Echo, 字段转换]
sticky: 1
comments: false
series: Echo 功能演示
seriesOrder: 9
---
这篇文章实际使用兼容字段。顶部封面来自 `image`，主分类只取 `categories` 第一项“功能演示”。

## 当前文件头部

```yaml
title: 兼容字段演示
published: 2026-12-16    # 转为发布日期
lastmod: 2026-12-16      # 转为更新时间
image: /demo/arcade.webp # 转为封面
categories: [功能演示, Astro] # 主分类为“功能演示”
sticky: 1               # 首页置顶，权重 1
comments: false         # 关闭本篇评论，优先于 comment
```

## 规则和地址

同时写主要字段时，`date / updated / cover / category` 优先。`pinned` 与 `sticky` 共同决定置顶，数字越大越靠前。

当前地址来自文件名 `compatibility-demo.md`。可通过 `slug` 或 `abbrlink` 固定地址，优先级为 `slug > abbrlink > 文件路径`。

全部字段转换规则见 Echo 独立文档的“文章迁移”。

---
title: Markdown 排版示例
date: 2026-12-16
description: 从最常用写法开始，对照源码和渲染结果。
category: 功能演示
tags: [Echo, 教程, 功能演示]
series: Echo 功能演示
seriesOrder: 2
cover: /demo/arcade.webp
---

这些示例可直接写进 `src/content/posts/` 的 Markdown 文件。文章头部字段见 Echo 独立文档的“新建文章”。

## 文字与引用

````markdown
**加粗**、*斜体*、~~删除线~~、`行内代码`。

> 一次只写清楚一个问题。

[关于页](/about/)
````

**加粗**、*斜体*、~~删除线~~、`行内代码`。

> 一次只写清楚一个问题。

[关于页](/about/)

## 任务清单与列表

````markdown
- [x] 安装依赖
- [x] 启动预览
- [ ] 发布第一篇文章

1. 修改站点名
2. 填写作者资料
3. 新建文章
````

- [x] 安装依赖
- [x] 启动预览
- [ ] 发布第一篇文章

1. 修改站点名
2. 填写作者资料
3. 新建文章

## 表格

````markdown
| 字段 | 作用 | 示例 |
| --- | --- | --- |
| title | 标题 | 第一篇文章 |
| category | 主分类 | 学习 |
| tags | 标签数组 | [Astro, 笔记] |
````

| 字段 | 作用 | 示例 |
| --- | --- | --- |
| title | 标题 | 第一篇文章 |
| category | 主分类 | 学习 |
| tags | 标签数组 | [Astro, 笔记] |

## 代码与复制

````markdown
```ts
const title: string = 'Hello Echo';
console.log(title);
```
````

```ts
const title: string = 'Hello Echo';
console.log(title);
```

代码块右上角可复制。长代码的高度由 `articleConfig.code.maxHeight` 控制。

## 图片与灯箱

````markdown
![海岸线](/demo/coast.webp)
````

![海岸线](/demo/coast.webp)

点击图片可以放大。文件在 `public/demo/coast.webp`，正文路径从 `/demo/` 开始。

## 标题与目录

文章的二、三级标题自动生成右侧目录。这里的每一节都是实际示例。完整说明见 Echo 独立文档的“Markdown 与 MDX”。

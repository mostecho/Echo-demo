---
title: 提示、折叠与标签页
date: 2026-12-16
description: 尝试提示样式、折叠展开、键盘切换和内容揭示。
category: 功能演示
tags: [Echo, 教程, 功能演示]
series: Echo 功能演示
seriesOrder: 3
cover: /demo/arcade.webp
sidebarPosts: [media-demo, charts-demo]
---

容器内支持 Markdown。嵌套组件时，外层比内层多一个冒号，各组件之间留空行。

## 五种提示

````markdown
:::note[说明]
这里放补充背景。
:::

:::tip[建议]
先完成一篇文章，再调整页面。
:::

:::info[信息]
配置更新后需要重新构建发布。
:::

:::warning[注意]
检查图片路径的大小写。
:::

:::danger[重要]
公开仓库能读到源码，请妥善保存私有内容。
:::
````

:::note[说明]
这里放补充背景。
:::

:::tip[建议]
先完成一篇文章，再调整页面。
:::

:::info[信息]
配置更新后需要重新构建发布。
:::

:::warning[注意]
检查图片路径的大小写。
:::

:::danger[重要]
公开仓库能读到源码，请妥善保存私有内容。
:::

## 折叠

````markdown
:::fold[展开查看命令]
```bash
npm ci
npm run dev
```
:::

:::fold[默认展开]{open}
使用 `open` 属性可让内容初始可见。
:::
````

:::fold[展开查看命令]
```bash
npm ci
npm run dev
```
:::

:::fold[默认展开]{open}
使用 `open` 属性可让内容初始可见。
:::

## 标签页

````markdown
::::tabs[本地使用]

:::tab[安装]
运行 `npm ci`。
:::

:::tab[启动]
运行 `npm run dev`。
:::

:::tab[检查]
运行 `npm run verify`。
:::

::::
````

::::tabs[本地使用]

:::tab[安装]
运行 `npm ci`。
:::

:::tab[启动]
运行 `npm run dev`。
:::

:::tab[检查]
运行 `npm run verify`。
:::

::::

点击标签切换，也可聚焦标签后用方向键、Home、End 操作。

## 行内交互

````markdown
答案藏在这里 :spoiler[Hello Echo]。

按 :kbd[Ctrl] + :kbd[K] 打开搜索。

:label[已完成]{type="tip"} :bubble[字段说明]{text="将鼠标移到文字上查看解释"}
````

答案藏在这里 :spoiler[Hello Echo]。

按 :kbd[Ctrl] + :kbd[K] 打开搜索。

:label[已完成]{type="tip"} :bubble[字段说明]{text="将鼠标移到文字上查看解释"}

完整写法和别名见 Echo 独立文档的“内容组件”。

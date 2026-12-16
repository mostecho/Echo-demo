---
title: 把第一篇笔记写成博客
date: 2026-12-08
description: 从正文到代码、公式与图表，一篇可以直接编辑的 Markdown 样例。
category: 写作
tags: [Markdown, 博客, 教程, 排版]
cover: /demo/arcade.webp
series: 建站手记
seriesOrder: 1
---

打开 `src/content/posts/writing.md`，对照页面和源文件试一遍。要在自己的站点新建文章，运行下面的命令，再打开生成的 `src/content/posts/hello.md`。

```bash
npm run new-post -- hello --title "你好，Echo" --category 随笔
npm run dev
# 在终端显示的地址后加 /posts/hello/
```

接下来的配置和示例清理见 [第一次建站](https://mostecho.github.io/Echo-docs/getting-started/first-blog/)。

## 文字与清单

用 *斜体* 表示书名，用 **粗体** 标记重点，~~删掉多余的句子~~。两个段落之间留一个空行。点击[这篇游记](/posts/island/)看看带插图的文章。

> 先写一句读者能用上的话，再想一个贴切的标题。

- [x] 写标题与摘要
- [x] 选择分类和标签
- [ ] 把示例换成自己的故事

### 一张对照表

| 字段 | 用处 | 示例 |
| --- | --- | --- |
| `category` | 主要分类 | 写作 |
| `tags` | 检索关键词 | `[Markdown, 教程]` |
| `pinned` | 在首页置顶 | `true` |

## 提示和折叠

:::note[插入图片]{type=tip}

将图片放在 `public/demo/` 下，正文里的路径从 `/demo/` 开始。点击下方的图片可以放大查看。

:::

![彩色拱廊](/demo/arcade.webp)

:::fold[展开查看本地预览命令]

```bash
npm run dev
```

:::

::::tabs[预览与检查]

:::tab[预览]

保存文件，查看浏览器中的变化。

:::

:::tab[检查]

打开第二个终端，运行 `npm run doctor` 检查文章的日期与路径。

:::

::::

## 公式与代码

把横坐标 $x$ 映射到波形上，振幅为 $A$，波长为 $L$。

$$
y=A\sin\left(\frac{2\pi x}{L}\right)
$$

```js
function wave(x, amplitude, length) {
  return amplitude * Math.sin(2 * Math.PI * x / length);
}
```

## 流程、数据与乐谱

```mermaid 一篇文章的旅程
flowchart LR
    A[草稿] --> B[预览] --> C[发布]
```

```chart 本周写作时间
{"type":"bar","data":{"labels":["周一","周三","周五"],"datasets":[{"label":"分钟","data":[20,45,35]}]}}
```

```abc 四小节练习
X:1
T:Morning
M:4/4
L:1/4
K:C
C D E F|G A B c|c B A G|F E D C|
```

更多组件的完整写法见 Echo 独立文档的“文章组件”。

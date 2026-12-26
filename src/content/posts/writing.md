---
title: 把第一篇笔记写成博客
date: 2026-12-08
description: 从手机里的一句话开始，给笔记取地址、写摘要、配封面，再用代码和图表讲清一个小实验。
category: 写作
tags: [Markdown, 博客, 教程, 排版]
cover: /demo/arcade.webp
series: 建站手记
seriesOrder: 1
sticky: 5
---

手机备忘录里只有一句话，“今天走了两公里，终于在日出前赶到了灯塔。”我想把它变成一篇能找到、能分享、过几个月还能补充的文章。先给它一个短地址，再慢慢改标题。

## 让标题和地址各做一件事

在自己的博客目录运行下面两行命令。`hello` 会成为文件名，中文标题则显示在首页和文章页。开发服务已经启动时只需要第一行。

```bash
npm run new-post -- hello --title "天亮以前去看海" --category 随笔
npm run dev
```

打开 `src/content/posts/hello.md`。两行 `---` 之间的内容叫 Front Matter，下面才是正文。我通常先补上摘要、分类和标签，日期沿用命令生成的那一天。

```markdown
---
title: 天亮以前去看海
date: 2026-12-01
description: 从码头到灯塔的两公里，沿路有三处适合停下来拍照。
category: 随笔
tags: [海边, 步行, 摄影]
draft: false
---

## 码头

五点十分，卖豆浆的小铺刚刚开门。
```

打开终端提示的地址，在末尾加上 `/posts/hello/`。现在试着改一下标题，刷新后网址仍然相同。把 `draft` 改成 `true` 可以继续在本地开发时预览，正式构建会跳过这篇草稿。草稿文件仍在源码仓库里，公开仓库不要放私密内容。

## 文字与清单

用 *斜体* 表示书名，用 **粗体** 标记重点，~~删掉多余的句子~~。两个段落之间留一个空行。点击[这篇游记](/posts/island/)看看带插图的文章。

> 先写一句读者能用上的话，再想一个贴切的标题。

- [x] 写标题与摘要
- [x] 选择分类和标签
- [ ] 在手机宽度下检查封面和表格

### 一张对照表

| 字段 | 用处 | 示例 |
| --- | --- | --- |
| `category` | 主要分类 | 写作 |
| `tags` | 检索关键词 | `[Markdown, 教程]` |
| `pinned` | 在首页置顶 | `true` |
| `series` | 把文章归入一个系列 | `海边散步` |
| `seriesOrder` | 系列里的阅读顺序 | `1` |

这一篇和[文章外挂标签实演](/posts/components/)共用同一个系列名。给连续几篇文章写上相同的 `series`，从 `1` 开始递增 `seriesOrder`，读者就可以按故事顺序阅读。

## 提示和折叠

:::note[插入图片]{type=tip}

我把每篇文章的照片放在单独的文件夹里。比如 `public/images/hello/sea.webp`，需要在正文和封面处用到的地址都是 `/images/hello/sea.webp`。暂时没有照片时，省略 `cover` 就有自动生成的封面。

```markdown
![从码头向东望去的海面](/images/hello/sea.webp)
```

下面这张是演示站的照片，点击可以放大。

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

## 发布前读最后一遍

把浏览器调窄到手机宽度。表格应该可以读，代码应该能复制，图表需要点一下才出现。回到首页，看看摘要能否帮读者判断这篇文章值不值得点开。

想直接复制上面那些组件的完整写法，可以继续看[用一篇游记试遍外挂标签](/posts/components/)。准备把文章发到网上时，去看[给小站一个固定地址](/posts/publish/)。

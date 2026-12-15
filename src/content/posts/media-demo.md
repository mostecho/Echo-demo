---
title: 媒体、卡片与时间线
date: 2026-12-16
description: 对照图组、音频、视频和内容卡片的写法与效果。
category: 功能演示
tags: [Echo, 教程, 功能演示]
series: Echo 功能演示
seriesOrder: 4
cover: /demo/coast.webp
---

图片使用演示站本地资源，音频为生成的短提示音。视频点击后加载平台播放器。

## 图片说明与图组

````markdown
::img[海岸]{src="/demo/coast.webp" alt="海岸线" caption="给图片加一行说明"}

:::gallery[两张照片]

![山顶](/demo/summit.webp)
![夜色](/demo/night.webp)

:::
````

::img[海岸]{src="/demo/coast.webp" alt="海岸线" caption="给图片加一行说明"}

:::gallery[两张照片]

![山顶](/demo/summit.webp)
![夜色](/demo/night.webp)

:::

## 本地音频

````markdown
::audio[提示音]{src="/demo/chime.wav"}
````

::audio[提示音]{src="/demo/chime.wav"}

自己的音频可放入 `public/audio/`，把 `src` 换成对应路径。

## 平台视频

````markdown
::bilibili[视频示例]{id="BV1GJ411x7h7"}
````

::bilibili[视频示例]{id="BV1GJ411x7h7"}

输入 BV 号，点击“加载视频”后显示播放器。说说页面提供自动封面，文章组件显示标题与加载按钮。

## 自有视频写法

将录像放入 `public/media/demo.mp4` 后使用。

```markdown
::video[演示录像]{src="/media/demo.mp4" poster="/demo/coast.webp"}
```

## 链接和仓库卡片

````markdown
::button[查看功能演示]{href="/posts/features/"}

::link[个性配置]{href="/posts/personalize/" desc="自定义首页、侧栏和关于页"}

::github[Astro]{repo="withastro/astro" desc="静态站点框架"}
````

::button[查看功能演示]{href="/posts/features/"}

::link[个性配置]{href="/posts/personalize/" desc="自定义首页、侧栏和关于页"}

::github[Astro]{repo="withastro/astro" desc="静态站点框架"}

## 内容卡片

````markdown
:::card[学习计划]
- 写下遇到的问题
- 给出可复现例子
- 记录最终结果
:::
````

:::card[学习计划]
- 写下遇到的问题
- 给出可复现例子
- 记录最终结果
:::

## 时间线

````markdown
::::timeline[建立博客]

:::timenode[第一步]
安装主题，启动本地预览。
:::

:::timenode[第二步]
发布文章，添加图片和组件。
:::

::::
````

::::timeline[建立博客]

:::timenode[第一步]
安装主题，启动本地预览。
:::

:::timenode[第二步]
发布文章，添加图片和组件。
:::

::::

## 行内组件

````markdown
:checkbox[已完成]{checked} :checkbox[待完成]

:typeit[记录每一次进步。]

:span[重点内容]{type="warning"}
````

:checkbox[已完成]{checked} :checkbox[待完成]

:typeit[记录每一次进步。]

:span[重点内容]{type="warning"}

---
title: 公式、流程图、图表与乐谱
date: 2026-12-16
description: 点击渲染按钮，查看可交互图表、流程图和 ABC 乐谱。
category: 功能演示
tags: [Echo, 教程, 功能演示]
series: Echo 功能演示
seriesOrder: 5
cover: /demo/signal.webp
---

公式直接渲染，流程图、图表与乐谱在点击后加载。每项保留源码，便于修改和排错。

## 数学公式

````markdown
行内公式 $E = mc^2$。

$$
y = A\sin(x)
$$
````

行内公式 $E = mc^2$。

$$
y = A\sin(x)
$$

## 流程图

````markdown
```mermaid 文章发布流程
flowchart LR
  A[编写] --> B[预览] --> C[检查] --> D[发布]
```
````

```mermaid 文章发布流程
flowchart LR
  A[编写] --> B[预览] --> C[检查] --> D[发布]
```

## 柱状图

````markdown
```chart 本周阅读
{
  "type": "bar",
  "data": {
    "labels": ["周一", "周二", "周三"],
    "datasets": [
      {"label": "页数", "data": [12, 20, 16]}
    ]
  }
}
```
````

```chart 本周阅读
{
  "type": "bar",
  "data": {
    "labels": ["周一", "周二", "周三"],
    "datasets": [
      {"label": "页数", "data": [12, 20, 16]}
    ]
  }
}
```

切换 `type` 为 `line` 可试折线图。图表配置使用 JSON，需去掉注释和尾逗号。

## ABC 乐谱

````markdown
```abc 音阶练习
X:1
T:Morning
M:4/4
L:1/4
K:C
C D E F|G A B c|c B A G|F E D C|
```
````

```abc 音阶练习
X:1
T:Morning
M:4/4
L:1/4
K:C
C D E F|G A B c|c B A G|F E D C|
```

更多支持类型见 Echo 独立文档的“公式与图表”。

---
title: 留一点空白给读者
date: 2026-11-22
description: 一次关于字号、行高和段落宽度的小实验。
category: 设计
tags: [排版, CSS, 前端]
---

在同一块屏幕上读一篇文章，试着把正文宽度固定到四十个汉字左右。换行时，眼睛会更容易找到下一行的开头。

```css
.prose-blog {
  max-width: 40em;
  margin-inline: auto;
  line-height: 1.85;
}
```

把这几行加到 `src/styles/custom.css`，再打开一篇长文章。改动前后，各读上整整一段，选自己舒服的那种。

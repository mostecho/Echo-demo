# Echo

Echo 是一个基于 Astro 的个人博客主题，支持文章、说说、图库、友链、评论、搜索和 GitHub Pages 部署。

## 快速开始

需要 Node.js 22.23.4 或更高版本。

```bash
npm ci
npm run setup
npm run dev
```

开发地址默认是 `http://localhost:4331/`。

## 使用教程

教程见独立的 [Echo 文档站](https://mostecho.github.io/Echo-docs/)。主题内提供 [功能演示](src/content/posts/features.md) 和文章写法示例，启动后访问 `/posts/features/` 查看效果。

## 常用命令

```bash
npm run check       # 类型检查
npm run verify      # 完整检查
npm run build       # 正式构建
npm run preview     # 预览构建结果
```

文章放在 `src/content/posts/`，说说放在 `src/content/moments/`，站点公共配置在 `src/config.ts`，页面数据在 `src/data/`。

## 许可证

Apache-2.0，详见 [LICENSE](LICENSE)。

<!-- maintainer -->
维护者可在演示站目录运行 `npm run release:theme` 生成 `output/echo-theme.zip`。打包内容包含主题源码、示例内容和配置文件。
<!-- /maintainer -->

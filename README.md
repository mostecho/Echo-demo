# Echo

Echo 是一个基于 Astro 的个人博客主题，支持文章、说说、图库、友链、评论、搜索和 GitHub Pages 部署。

在线体验见 [Echo 演示站](https://mostecho.github.io/Echo-demo/)，安装、配置、写作和部署见 [Echo 文档站](https://mostecho.github.io/Echo-docs/)。

## 快速开始

需要 Node.js 22.23.4 或更高版本。在终端运行 `node -v` 查看版本。

<!-- github-template -->
在你存放项目的目录运行以下命令。Astro 会从这个仓库创建 `my-blog`，可以换成自己的目录名。

```bash
npm create astro@5.3.3 my-blog -- --template mostecho/Echo-demo --no-install --no-git --yes
cd my-blog
```

也可以在仓库选择 **Code → Download ZIP**，解压后进入包含 `package.json` 的目录。
<!-- /github-template -->

```bash
npm ci          # 按锁文件安装依赖。依赖已安装时可跳过
npm run setup   # 设置站点名、作者和主色，也可稍后再改
npm run dev     # 在浏览器打开终端显示的地址，默认 http://localhost:4331/
```

- **第一次用 Astro** · 从修改资料、写第一篇文章到清理示例。[第一次建站](https://mostecho.github.io/Echo-docs/getting-started/first-blog/)
- **已有博客** · 从 Hexo、其他 Astro 主题、Hugo 或 Jekyll 迁移文章和资源，并处理旧链接。[迁移博客](https://mostecho.github.io/Echo-docs/getting-started/migrate/)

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
## 打包与发布

`npm run release:theme` 生成 `output/echo-theme.zip`，包含主题源码、示例内容和配置文件。

`npm run pack:installer` 生成 npm 初始化包。版本号来自 `packages/create-astro-echo/package.json`。以 `0.1.0` 为例，下面的命令在相邻目录创建测试站，然后登录 npm 并发布。

```bash
npm run pack:installer
npm exec --yes --package=./output/create-astro-echo-0.1.0.tgz -- create-astro-echo ../echo-test-blog
cd ../echo-test-blog
npm run verify
cd -
npm login
npm whoami
npm publish ./output/create-astro-echo-0.1.0.tgz --access public
```

npm 发布后，读者可以执行 `npm create astro-echo@0.1.0 my-blog` 创建站点并安装依赖。
<!-- /maintainer -->

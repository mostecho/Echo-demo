# Echo

Echo 是一个基于 Astro 的个人博客主题。用 Markdown 或 MDX 写文章，用说说记录日常，也可以配上图库、友链和关于页。

[在线演示](https://mostecho.github.io/Echo-demo/) · [使用文档](https://mostecho.github.io/Echo-docs/) · [反馈问题](https://github.com/mostecho/Echo-demo/issues)

## 看看 Echo 的效果

- 置顶和分类可以从[首页](https://mostecho.github.io/Echo-demo/)体验，代码、公式和图表可以在[文章示例](https://mostecho.github.io/Echo-demo/posts/writing/)中查看。
- 日常内容示例可看[说说](https://mostecho.github.io/Echo-demo/moments/)、[图库](https://mostecho.github.io/Echo-demo/gallery/)和[关于页](https://mostecho.github.io/Echo-demo/about/)。

## 快速开始

使用 Node.js **22.23.4 或更高的 LTS 版本**。在项目终端运行 `node -v` 检查版本。

<!-- github-template -->
### 下载 ZIP

[下载源码压缩包](https://github.com/mostecho/Echo-demo/archive/refs/heads/main.zip)，解压后打开包含 `package.json` 的文件夹。

### 用 Git 克隆

如果已安装 Git，在存放项目的目录运行：

```bash
git clone https://github.com/mostecho/Echo-demo.git my-blog
cd my-blog
```

### 用 Astro 向导

```bash
npm create astro@5.3.3 -- --template mostecho/Echo-demo
```

按提示填写目录，建好后进入该目录。如果已让向导安装依赖，可以跳过下面的 `npm ci`。
<!-- /github-template -->

### 启动博客

```bash
npm ci
npm run setup  # 可选，设置站点名、作者和主色
npm run dev
```

在浏览器打开终端显示的地址，默认是 `http://localhost:4331/`。

## 开始写作

```bash
npm run new-post -- hello --title "我的第一篇文章"
```

编辑生成的 `src/content/posts/hello.md`，在本地访问 `/posts/hello/`。

| 想修改什么 | 文件位置 |
| --- | --- |
| 站点名、头像、联系方式、导航和外观 | `src/config.ts` |
| 首页、关于页、文章侧栏等配置 | `src/data/` |
| 文章和说说 | `src/content/posts/`、`src/content/moments/` |
| 头像、封面与附件 | `public/` |
| 自定义样式 | `src/styles/custom.css` |

[第一次建站](https://mostecho.github.io/Echo-docs/getting-started/first-blog/)介绍了如何替换示例资料。[迁移博客](https://mostecho.github.io/Echo-docs/getting-started/migrate/)说明了如何搬运已有文章、附件和旧链接。

## 检查和部署

```bash
npm run verify      # 配置检查、类型检查、测试和本地预览构建
```

仓库自带 GitHub Pages 工作流，推送到自己的仓库后按[部署教程](https://mostecho.github.io/Echo-docs/deployment/github-pages/)启用 GitHub Actions。使用其他静态托管时，配置 `SITE_URL`，运行 `npm run build`，发布 `dist/`。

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

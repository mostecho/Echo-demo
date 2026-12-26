# Echo

Echo 是一个基于 Astro 的个人博客主题。用 Markdown 或 MDX 写文章，用说说记录日常，也可以配上图库、友链和关于页。

[在线演示](https://mostecho.github.io/Echo-demo/) · [使用文档](https://mostecho.github.io/Echo-docs/) · [反馈问题](https://github.com/mostecho/Echo-demo/issues)

## 看看 Echo 的效果

- 置顶和分类可以从[首页](https://mostecho.github.io/Echo-demo/)体验，从[写作示例](https://mostecho.github.io/Echo-demo/posts/writing/)入门，在[外挂标签实演](https://mostecho.github.io/Echo-demo/posts/components/)里切换标签、播放音视频、生成图表和复制源码。
- 日常内容示例可看[说说](https://mostecho.github.io/Echo-demo/moments/)、[图库](https://mostecho.github.io/Echo-demo/gallery/)和[关于页](https://mostecho.github.io/Echo-demo/about/)。

## 快速开始

使用 Node.js **22.23.4 或更高的 LTS 版本**。在项目终端运行 `node -v` 检查版本。

新站默认没有文章、说说、示例作者资料和照片。先准备一个空目录，已有博客请直接看[升级已有博客](#升级已有博客)。

<!-- github-template -->
### 用安装器创建新站

在存放博客的父目录打开终端，运行以下三行。第一行从本项目的 GitHub Pages 下载已通过测试的安装器，创建空白博客并安装依赖。

```bash
npx https://mostecho.github.io/Echo-demo/downloads/create-astro-echo.tgz init my-blog
cd my-blog
npm run dev
```

使用 pnpm 11 时，在第一行末尾加 `--pm pnpm`，启动用 `pnpm run dev`。如果已经在空目录内，可省略 `my-blog` 和第二行。安装器会拒绝非空目录。

也可直接[下载空白主题 ZIP](https://mostecho.github.io/Echo-demo/downloads/echo-theme.zip) 或[核对 SHA256](https://mostecho.github.io/Echo-demo/downloads/SHA256SUMS)。下载受限时请从源码创建。

### 从源码创建新站

`Echo-demo` 同时维护主题和演示站。克隆或下载 [main.zip](https://github.com/mostecho/Echo-demo/archive/refs/heads/main.zip) 得到的是带文章的演示源码。用下面的命令在旁边创建独立博客，保留演示站供对照。已经下载并解压的用户直接在源码根目录从 `npm install` 开始。

```bash
git clone https://github.com/mostecho/Echo-demo.git
cd Echo-demo
npm install
npm run create -- ../my-blog
cd ../my-blog
```

创建命令会安装新站依赖。使用 pnpm 11 创建时运行 `npm run create -- init ../my-blog --pm pnpm`。只需生成文件时可加 `--no-install`，再在新目录运行 `npm install` 或 `pnpm install`。请在 `my-blog` 中写作、初始化自己的 Git 仓库并部署。想看示例时在 `Echo-demo` 运行 `npm run dev`。
<!-- /github-template -->

### 使用独立主题包

如果拿到 0.1.4 起的 `echo-theme.zip`，解压后在含 `package.json` 的目录执行 `npm install`。通过创建命令已安装依赖的用户可直接启动。

### 启动博客

```bash
npm run dev
```

另开一个终端运行 `npm run config`，填写站点名和作者。也能用 `node scripts/setup.mjs` 逐项回答问题。

pnpm 站点使用 `pnpm run config` 和 `pnpm run dev`。新建文章用 `pnpm run new-post hello`，不加 npm 的参数分隔符。提交 `pnpm-lock.yaml` 和 `pnpm-workspace.yaml`，升级或回退后用 `pnpm install` 和 `pnpm run verify`。

在浏览器打开终端显示的地址，默认是 `http://localhost:4331/`。需要换端口时，运行 `npm run dev -- --port 4400`。

`npm install` 安装依赖时会显示 Echo 图案、主题版本和仓库地址。`npm run dev` 启动时也会显示。若只改了文章或配置，直接启动即可。

| 想做什么 | 运行命令 |
| --- | --- |
| 本地写作 | `npm run dev` |
| 在浏览器中改配置 | `npm run config` |
| 新建文章 | `npm run new-post -- hello` |
| 检查站点并在本地构建 | `npm run verify` |
| 查看上一次构建 | `npm run preview` |
| 清理生成文件和缓存 | `node src/lib/echo-cli.mjs clean` |

清理前请停止开发和预览服务。该命令只清理 `dist/`、`.astro/`、`node_modules/.astro/` 和 `node_modules/.vite/`。文章、配置、已安装的依赖和 `output/` 下的升级备份都会保留。清理后可直接运行 `npm run dev`，如需预览静态页面，请先重新构建。

## 用浏览器配置

在第二个终端执行 `npm run config`，打开 [本地面板](http://127.0.0.1:4399/)。可以直接编辑作者资料、关于页的经历与手记，或搜索要改的设置。首页卡片、独立页面和搜索收录分开配置。点击「暂不生效」可以定位关联开关。点击「检查并保存」核对变更。保存写回 TypeScript 文件，刷新博客预览即可查看。关闭面板服务前可以撤销上一次保存，更多操作见[配置面板](https://mostecho.github.io/Echo-docs/configuration/panel/)。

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

[第一次建站](https://mostecho.github.io/Echo-docs/getting-started/first-blog/)介绍了如何填写个人资料和发布文章。[迁移博客](https://mostecho.github.io/Echo-docs/getting-started/migrate/)说明了如何搬运已有文章、附件和旧链接。

## 升级已有博客

先提交改动并另存未跟踪的资料，关闭开发服务和配置面板。将可信的新版主题解压到博客旁边的 `echo-theme/`，在**自己的博客根目录**执行。预检只显示变更，发现冲突会停止。

```bash
node scripts/upgrade.mjs ../echo-theme
node scripts/upgrade.mjs ../echo-theme --apply
npm ci
npm run verify
```

如果旧版缺少升级脚本，首次使用 `node ../echo-theme/scripts/upgrade.mjs ../echo-theme`，核对后在末尾加 `--apply`。请保留并提交根目录的 `echo-theme.json`，它记录已安装版本的原始主题文件摘要。

升级会保留文章、说说、页面数据、站点设置、图库、附件、环境变量、部署设置和 `custom.css`。主题代码采用三方比较，遇到双边修改时按[升级与回退教程](https://mostecho.github.io/Echo-docs/getting-started/upgrade/)处理。需要撤销时运行 `node scripts/upgrade.mjs --rollback`，再运行 `npm ci` 和 `npm run verify`。本地仅保留最近一次升级的文件备份。

## 检查和部署

```bash
npm test            # 运行脚本和升级测试，不生成站点
npm run verify      # 配置检查、类型检查、测试和本地预览构建
```

若启动时找不到 `astro` 或 `typescript`，先在项目根目录运行 `npm ci --include=dev`，再执行 `npm run verify`。请保留 `package-lock.json`。需要其他 Astro 子命令时可用 `npm exec -- astro --help` 查看。

仓库自带 GitHub Pages 工作流，推送到自己的仓库后按[部署教程](https://mostecho.github.io/Echo-docs/deployment/github-pages/)启用 GitHub Actions。使用其他静态托管时，配置 `SITE_URL`，运行 `npm run build`，发布 `dist/`。

## 许可证

主题代码使用 [Apache-2.0](LICENSE)。图库图片来源与署名见 `src/data/photos.json` 的 `artist` 和 `desc`。示例图片、作者标识和第三方图标需分别核对使用条件。Devicon 说明见 [LICENSE](public/icons/devicon/LICENSE)。品牌图标由 Iconify 整理自 Dave Gandy 的 [Font Awesome 6 Brands](https://github.com/FortAwesome/Font-Awesome)，使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

升级请阅读 [升级与回退](https://mostecho.github.io/Echo-docs/getting-started/upgrade/)。报告敏感问题前请阅读 [安全说明](SECURITY.md)。

<!-- maintainer -->
## 参与和发布

贡献流程见 [CONTRIBUTING.md](CONTRIBUTING.md)。修改主题核心或版本后先在干净的示例仓库运行 `node scripts/theme-manifest.mjs`，检查并提交生成的清单。再运行 `npm run test:release`，生成并复核以下文件。

- `output/echo-theme.zip` 为干净的站点模板，包含主题、配置面板和锁文件。
- `output/create-astro-echo-<版本>.tgz` 为本地安装器，版本来自 `packages/create-astro-echo/package.json`。
- `output/SHA256SUMS` 记录本次验证的两个包的摘要。单独重打任一包后请重新验收。

变更示例图后先运行 `node scripts/optimize-images.mjs`。发布前复核版本、素材来源和 npm 包名归属。以上命令都不会发布到 npm。
<!-- /maintainer -->

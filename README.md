# <img src="public/favicon.svg" width="30" height="30" alt="" /> Echo

基于 Astro 的静态博客主题。用 Markdown 或 MDX 写作，在本地面板配置站点、文章布局和个人主页。

[使用文档](https://mostecho.github.io/Echo-docs/) · [文章示例](https://mostecho.github.io/Echo-demo/posts/writing/) · [外挂标签](https://mostecho.github.io/Echo-demo/posts/components/) · [反馈问题](https://github.com/mostecho/Echo-demo/issues)

<!-- github-template -->
## 安装

Node.js ≥ 22.23.4，支持 npm 和 pnpm 11。安装器创建独立博客，演示内容仅保留在本仓库。

```bash
npx "https://mostecho.github.io/Echo-demo/downloads/create-astro-echo.tgz?v=0.1.19" init my-blog
cd my-blog
npm run dev
```

可在 `init my-blog` 后加 `--title "山海之间" --name "南屿" --hue 188`。使用 pnpm 时加 `--pm pnpm`，启动用 `pnpm run dev`。

[独立 ZIP](https://mostecho.github.io/Echo-demo/downloads/echo-theme.zip) · [SHA256](https://mostecho.github.io/Echo-demo/downloads/SHA256SUMS) · [源码安装](https://mostecho.github.io/Echo-docs/getting-started/install/#从源码创建)
<!-- /github-template -->

## 配置

`npm run config` 启动本地面板。配置直接写入项目文件，可纳入 Git 管理。

| 范围 | 文件 |
| --- | --- |
| 站点、作者、导航、外观与服务 | `src/config.ts` |
| 首页、文章、关于页及其他独立页面 | `src/data/` |
| 文章与说说 | `src/content/posts/`、`src/content/moments/` |
| 图片与附件 | `public/` |
| 自定义样式 | `src/styles/custom.css` |
| 部署地址及服务参数 | `.env` 或托管平台环境变量 |

[配置总览](https://mostecho.github.io/Echo-docs/getting-started/first-blog/) · [配置面板](https://mostecho.github.io/Echo-docs/configuration/panel/) · [文章字段](https://mostecho.github.io/Echo-docs/writing/create/)

## 常用命令

| 用途 | npm | pnpm |
| --- | --- | --- |
| 安装依赖 | `npm install` | `pnpm install` |
| 本地开发 | `npm run dev` | `pnpm run dev` |
| 配置面板 | `npm run config` | `pnpm run config` |
| 新建文章 | `npm run new-post -- notes` | `pnpm run new-post notes` |
| 检查并构建预览 | `npm run verify` | `pnpm run verify` |
| 正式构建 | `npm run build` | `pnpm run build` |

## 部署

[GitHub Pages](https://mostecho.github.io/Echo-docs/deployment/github-pages/) 工作流自动读取站点地址。使用[其他静态托管](https://mostecho.github.io/Echo-docs/deployment/hosting/)时在配置面板填写发布地址，或设置 `SITE_URL`，发布目录为 `dist/`。

## 许可证

主题代码使用 [Apache-2.0](LICENSE)。图库图片来源与署名见 `src/data/photos.json` 的 `artist` 和 `desc`。示例图片、作者标识和第三方图标需分别核对使用条件。Devicon 说明见 [LICENSE](public/icons/devicon/LICENSE)。品牌图标由 Iconify 整理自 Dave Gandy 的 [Font Awesome 6 Brands](https://github.com/FortAwesome/Font-Awesome)，使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

报告敏感问题前请阅读 [安全说明](SECURITY.md)。

<!-- maintainer -->
## 参与和发布

贡献流程见 [CONTRIBUTING.md](CONTRIBUTING.md)。修改主题核心或版本后先在干净的示例仓库运行 `node scripts/theme-manifest.mjs`，检查并提交生成的清单。再运行 `npm run test:release`，生成并复核以下文件。

- `output/echo-theme.zip` 为干净的站点模板，包含主题、配置面板和锁文件。
- `output/create-astro-echo-<版本>.tgz` 为本地安装器，版本来自 `packages/create-astro-echo/package.json`。
- `output/SHA256SUMS` 记录本次验证的两个包的摘要。单独重打任一包后请重新验收。

变更示例图后先运行 `node scripts/optimize-images.mjs`。发布前复核版本、素材来源和 npm 包名归属。以上命令都不会发布到 npm。
<!-- /maintainer -->

# 参与 Echo

这里维护 Astro 主题和演示站。教程在 [Echo-docs](https://github.com/mostecho/Echo-docs)。提交问题时注明使用的仓库、提交号或 ZIP 日期，方便区分个人改版和通用模板。安全问题请阅读 [SECURITY.md](SECURITY.md)。

## 开发与测试

在独立目录保留一份原始示例。使用 `.nvmrc` 指定的 Node.js 和 npm 锁文件。请勿提交本机环境文件、构建产物或个人内容。

```bash
npm ci
npm run dev
# 在另一个终端按需打开本机配置面板
npm run config
```

提交前先运行 `npm run verify`。涉及路由、搜索、内容组件或可见性时，关闭开发服务后在保留默认示例和页面开关的工作副本运行 `node scripts/check-encrypted-build.mjs`。它临时创建测试文章并检查子路径、索引和渲染结果。默认合并请求检查执行静态集成测试。

要复现浏览器测试，设置 `PLAYWRIGHT_MODULE` 指向本机 Playwright 的 `index.mjs`，用 `BROWSER_ENGINE` 选择 `chromium`（默认）、`firefox` 或 `webkit`，然后运行 `node scripts/check-encrypted-build.mjs`。可用 `BROWSER_EXECUTABLE` 指定本机 Edge 等 Chromium 系可执行文件。请为每个浏览器单独运行，避免临时文章相互影响。截图保存在 `output/playwright/`。Firefox 检查触控和窄视口，未模拟移动端 UA。

在 GitHub Actions 手动运行 **Pull request checks** 会额外执行 Windows 上的 Chromium、Linux 上的 Firefox、macOS 上的 WebKit。Playwright 安装在 runner 的临时目录中。变更 Mermaid、Chart.js 或 ABCJS 版本时，请确认普通和 ELK 流程图随正文生成，浏览器不请求布局引擎。检查图表与谱面滚动到附近后自动出现，并复测断网重试。

### 移动端和桌面回归

在演示站仓库设置好 `PLAYWRIGHT_MODULE`，构建后运行 `npm run preview`。另开一个终端，使用实际预览地址（包括部署子路径和末尾斜杠）执行以下命令。示例使用根路径。

```bash
node scripts/visual-check.mjs http://127.0.0.1:4321/ before
# 修改代码，重新构建并重启预览
node scripts/visual-check.mjs http://127.0.0.1:4321/ after before
```

工具遍历 `dist/` 的 HTML 文件，在 320、390、820 和 1360 像素宽的五组视口与配色下检查横向溢出、重复 ID、本地图片、控件名称和页面异常。首屏截图和问题列表保存在 `output/visual/`。对比时请保持浏览器、系统字体和示例数据一致。任一颜色通道相差超过 24 的像素占比高于 1% 时会报告变化，请人工复核。新页面没有基准图时也会提示。外部请求被拦截，播放器和评论服务的可用性需单独检查。


涉及安装、依赖、示例或脚本时运行 `npm run test:release`。该命令需要 npm、tar 和系统 ZIP 工具，在临时目录逐文件对比独立 ZIP、安装器和 `npm run create` 的结果，构建空站，写入文章后测试升级与回退。请从干净的演示仓库打包。新增演示文章和图片只放在演示站。新加的配置文件若包含演示资料，在 `scripts/stage-theme.mjs` 里声明新站初始值，并补上验收断言。检查生成物里没有个人信息和演示素材。

`src/lib/echo-cli.mjs` 由 Node 直接运行，安装阶段只打印横幅，不加载浏览器代码或第三方模块。它位于旧升级器认可的主题目录中。验证安装时先检查 `npm ci`、`npm run dev`、`node src/lib/echo-cli.mjs clean` 和自定义端口，再确认 `npm run verify:production` 能用于现有部署工作流。

当前锁文件中只有 SVGO 引用 `css-select`。覆盖到 7.0.0 让它使用修复后的 `domutils`。更新 SVGO 时检查能否移除覆盖，并复测 SVG 中的样式选择器、生产构建和 `npm audit`。

## 图标与按需加载

- `src/lib/lucide.mjs` 只保存正在使用的 Lucide 图形。`glyphs` 的键对应 `IconKey` 中的线条图标，音乐与列表按钮单独导出。`src/lib/brand-icons.mjs` 保存品牌路径。两份文件保留来源和许可，新增图标时同步更新页面和面板的测试。
- `src/scripts/mermaid.ts` 是流程图的延迟加载入口。Mermaid 和 ELK 插件应一起测试，插件只注册布局，实际引擎在使用指定布局时加载。避免在全站入口静态导入图表包。
- 比较依赖大小时，使用同一平台、同一 npm 版本和全新 `npm ci` 目录。运行开发服务后产生的 Vite 缓存要单独统计。

## 配置代码的分工

| 位置 | 用途 |
| --- | --- |
| `src/config.ts` 和 `src/data/` | 站长编辑的全局配置和各页资料，避免为同一设置再建副本 |
| `src/lib/config-defaults.ts` | 读取时的兼容默认值、复用资料和传给导航栏的搜索参数 |
| `scripts/settings/fields.mjs` | 面板字段的文件、对象、键名、展示分组、条件与范围。相同写入路径只能登记一次 |
| `scripts/settings/model.mjs`、`scripts/config-source.mjs` | 读写静态值、校验和撤销，保留无法安全编辑的表达式 |
| `scripts/settings/form.js`、`controls.js`、`panel.js` | 表单和关联跳转、复合控件、页面状态与保存复核 |

增加设置时检查名称、默认值、作用页面及与其他开关的关系。需要升级兼容的字段只在读取时补默认值。用 `npm test` 验证一处改动没有改写其他设置。

## 维护升级兼容性

1. 新配置放在站长可编辑的位置，同时让读取逻辑支持缺少该字段的旧配置。不要向已有博客自动写入示例文章、默认设置或图片。历史文件摘要位于 `scripts/upgrade/legacy.json`，请保留原始值。
2. 检查 `scripts/upgrade/manifest.mjs` 中的主题范围。新 CLI 文件还要加入 `tools`。范围变化需要从新版目录执行升级脚本，旧脚本会拒绝无法识别的路径。源码仓库的打包工具、安装器源码和工作流由维护者单独管理。
3. 发布不同的主题代码时同步提升根目录 `package.json`、`package-lock.json` 和安装器的版本。在干净的发行源码上运行 `node scripts/theme-manifest.mjs`，检查 `echo-theme.json` 并提交。个人站点不要重新生成这份清单。
4. 运行 `npm run test:release`。该命令会检查清单、比较安装结果、为临时站点修改作者并创建草稿，模拟下一版本的升级、构建和回退。另用真实上一版的副本验证兼容性，尤其注意站点新增的内容和定制组件。

## 提交改动

一次提交集中解决一个问题。修改已有网址、配置默认值或内容格式时，写明兼容方式和回退方法，并同步使用文档。界面改动请检查手机和桌面、深浅主题、键盘焦点和系统减少动态效果。修改设置时同步检查面板、命令行和生成的页面，避免只修改显示文案。

合并请求自动检查构建、内容与安装包。工作流不在合并请求中部署或发布。维护者发布前请核对版本、`output/SHA256SUMS`、文档地址、素材来源和实际托管配置。

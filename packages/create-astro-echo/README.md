# create-astro-echo

创建带完整主题源码的 Astro 博客，不带演示文章、说说、图库和作者资料。需要 Node.js 22.23.4 或更高版本。已有博客请按[升级与回退](https://mostecho.github.io/Echo-docs/getting-started/upgrade/)操作。

## 本地安装包

在下载目录运行，文件名按实际版本修改。默认使用 npm，已安装 pnpm 11 时可以在第一行末尾加上 `--pm pnpm`。

```bash
npx ./create-astro-echo-0.1.13.tgz init my-blog
cd my-blog
npm run dev
```

## 从 npm 创建

仅适用于官方版本已上架的情况。选择一组命令。原有的 `npm create astro-echo my-blog` 仍可用。

```bash
npx create-astro-echo init my-blog
cd my-blog
npm run new-post -- hello --title "我的第一篇文章"
npm run dev
```

```bash
pnpm dlx create-astro-echo init my-blog
cd my-blog
pnpm run new-post hello --title "我的第一篇文章"
pnpm run dev
```

- 在空目录直接执行 `init` 可省略目录名。非空目标会停止创建。
- `--pm npm` 或 `--pm pnpm` 可覆盖自动选择。使用 `--no-install` 仅生成文件，随后在站点目录运行 `npm install` 或 `pnpm install`。下载中断时也可这样重试。
- [第一次建站](https://mostecho.github.io/Echo-docs/getting-started/first-blog/) · [迁移已有博客](https://mostecho.github.io/Echo-docs/getting-started/migrate/) · [源码安装](https://github.com/mostecho/Echo-demo)

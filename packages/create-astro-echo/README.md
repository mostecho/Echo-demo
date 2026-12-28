# create-astro-echo

创建独立的 Echo 博客，包含主题源码和本地配置面板。需要 Node.js ≥ 22.23.4。

```bash
npx "https://mostecho.github.io/Echo-demo/downloads/create-astro-echo.tgz?v=0.1.19" init my-blog
cd my-blog
npm run dev
```

| 选项 | 用途 |
| --- | --- |
| `--title`、`--name`、`--bio` | 站点名称、作者昵称、个人简介 |
| `--hue` | 主色色相，0 至 360 的整数 |
| `--pm pnpm` | 使用 pnpm 11 安装依赖 |
| `--no-install` | 仅生成文件，保留上述配置 |

省略目录名时使用当前空目录。安装中断后可在项目内运行 `npm install` 或 `pnpm install`。

[安装方式](https://mostecho.github.io/Echo-docs/getting-started/install/) · [配置总览](https://mostecho.github.io/Echo-docs/getting-started/first-blog/)

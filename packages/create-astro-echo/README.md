# create-astro-echo

用 Echo 主题创建一个独立的 Astro 博客。需要 Node.js 22.23.4 或更高版本。

```bash
npm create astro-echo@0.1.0 my-blog
cd my-blog
npm run setup
npm run dev
```

命令在空目录中创建项目并安装依赖。仅生成源码时使用 `npm create astro-echo@0.1.0 my-blog -- --no-install`，再进入目录执行 `npm ci`。

生成的项目包含完整主题源码，可直接修改。安装器的新版本用于创建新站，已有站点可按 [更新主题](https://mostecho.github.io/Echo-docs/deployment/hosting/#更新主题) 合并新版源码。

- [第一次建站](https://mostecho.github.io/Echo-docs/getting-started/first-blog/)
- [迁移已有博客](https://mostecho.github.io/Echo-docs/getting-started/migrate/)

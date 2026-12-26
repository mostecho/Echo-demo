// 新建文章：npm run new-post -- my-first-post --title "我的第一篇" --category 随笔
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { stringify } from 'yaml';
import { postId, postRouteErrors, scanPosts } from './content-ids.mjs';

const usage = '用法：npm run new-post -- <文件名> [--title 标题] [--category 分类] [--mdx] [--draft]';

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      title: { type: 'string' },
      category: { type: 'string' },
      mdx: { type: 'boolean' },
      draft: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(usage);
    process.exit(0);
  }
  if (positionals.length !== 1) throw new Error(usage);
  const [slug] = positionals;
  if (!/^[\p{L}\p{N}_-]+$/u.test(slug)) throw new Error('文件名只能包含字母、数字、中文、下划线和连字符');
  const title = values.title ?? slug;
  const category = values.category ?? '未分类';
  if (!title.trim() || !category.trim()) throw new Error('标题和分类不能为空');

  const ext = values.mdx ? 'mdx' : 'md';
  const file = path.join('src', 'content', 'posts', `${slug}.${ext}`);
  const id = postId(`${slug}.${ext}`, {});
  const conflicts = postRouteErrors([...scanPosts(), { entry: file, id }]);
  if (conflicts.length) throw new Error(conflicts.join('\n'));

  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  const frontMatter = stringify({ title, description: '', date: today, category, tags: [], draft: values.draft ?? false });
  const body = `---
${frontMatter}# cover: /photos/example-md.webp   # 留空会自动生成海报封面
# series: 系列名                    # 同名文章组成一个系列
# pinned: true                      # 首页大卡
# hidden: true                      # 不出现在任何列表里
# encrypted: true                   # 需要同时设置 password
---

从这里开始写。
`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body, { flag: 'wx' });
  console.log(`已创建 ${file}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

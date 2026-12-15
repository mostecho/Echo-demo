import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parse } from 'yaml';

export function postId(entry, { slug, abbrlink }) {
  const custom = slug ?? abbrlink;
  if (custom !== undefined && custom !== '') return String(custom);
  return entry.replace(/\.[^.]+$/, '').toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}\-_/]+/gu, '');
}

export function* scanPosts(dir = join('src', 'content', 'posts')) {
  if (!existsSync(dir)) return;
  function* visit(parent) {
    for (const f of readdirSync(parent, { withFileTypes: true })) {
      if (f.name.startsWith('.')) continue;
      const file = join(parent, f.name);
      if (f.isDirectory()) yield* visit(file);
      else if (f.isFile() && /\.(md|mdx)$/.test(f.name)) {
        const entry = relative(dir, file).split(sep).join('/');
        const raw = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
        const head = /^---[\t ]*\r?\n([\s\S]*?)^---[\t ]*\r?$/m.exec(raw);
        if (!head || head.index !== 0) yield { entry, error: '缺少 Front Matter' };
        else {
          try {
            const data = parse(head[1]) ?? {};
            yield { entry, data, id: postId(entry, data) };
          } catch { yield { entry, error: 'Front Matter 解析失败' }; }
        }
      }
    }
  }
  yield* visit(dir);
}

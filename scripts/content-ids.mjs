import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parse } from 'yaml';
import { validContentDate } from '../src/lib/content-fields.mjs';

export function postId(entry, { slug, abbrlink }) {
  const custom = slug ?? abbrlink;
  if (custom !== undefined && custom !== '') return String(custom);
  return entry.replace(/\.[^.]+$/, '').toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}\-_/]+/gu, '');
}

export function scanPosts(dir = join('src', 'content', 'posts')) {
  return scanEntries(dir, /\.(md|mdx)$/);
}

export function scanMoments(dir = join('src', 'content', 'moments')) {
  return scanEntries(dir, /\.md$/);
}

export function dateErrors(entries, moments = false) {
  const errors = [];
  for (const { entry, data, error } of entries) {
    const name = (moments ? 'moments/' : 'posts/') + entry;
    if (error) {
      if (moments) errors.push(name + '：' + error);
      continue;
    }
    if (data.date === undefined && (moments || data.published === undefined))
      errors.push(name + (moments ? '：缺少 date' : '：缺少 date（或 published）'));
    for (const key of moments ? ['date'] : ['date', 'published', 'updated', 'lastmod']) {
      if (data[key] !== undefined && !validContentDate(data[key]))
        errors.push(name + '：' + key + ' 不是有效日期，请检查年月日和时间。');
    }
  }
  return errors;
}

function* scanEntries(dir, extension) {
  if (!existsSync(dir)) return;
  function* visit(parent) {
    for (const f of readdirSync(parent, { withFileTypes: true })) {
      if (f.name.startsWith('.')) continue;
      const file = join(parent, f.name);
      if (f.isDirectory()) yield* visit(file);
      else if (f.isFile() && extension.test(f.name)) {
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

/** Validate before Astro can merge two entries with the same collection ID. */
export function postRouteErrors(posts) {
  const seen = new Map();
  const errors = [];
  for (const { entry, id, error } of posts) {
    if (error) { errors.push(`${entry}：${error}`); continue; }
    // eslint-disable-next-line no-control-regex -- reject control characters in URLs
    if (!id || id.split('/').some(part => !part || part === '.' || part === '..') || /[\\?#%\u0000-\u001f]/.test(id)) {
      errors.push(`${entry}：无效的文章地址（${id}）`);
      continue;
    }
    // Avoid producing two different pages that share a file on macOS or Windows.
    const key = id.normalize('NFC').toLowerCase();
    if (seen.has(key)) errors.push(`${entry}：地址与 ${seen.get(key)} 重复（${id}）`);
    else seen.set(key, entry);
  }
  return errors;
}

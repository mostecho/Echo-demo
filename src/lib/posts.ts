import { getCollection, type CollectionEntry } from 'astro:content';

export type PostEntry = CollectionEntry<'posts'>;

/** 传给 React 岛的精简文章数据，只含可序列化字段 */
export interface PostLite {
  slug: string;
  title: string;
  description: string;
  date: string;
  updated?: string;
  category: string;
  tags: string[];
  cover?: string;
  pinned: boolean;
  weight: number;
  home: boolean;
  hidden: boolean;
  encrypted: boolean;
  /** 外链文章：首页置顶卡片直接打开该地址 */
  external?: string;
  series?: string;
  seriesOrder?: number;
  minutes: number;
  words: number;
}

export interface MomentLite {
  id: string;
  date: string;
  text: string;
  mood?: string;
}

const CJK = /[\u3400-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g;

/** 去掉代码块和常见 Markdown/MDX 语法，得到可用于统计与搜索的纯文本 */
export function toPlainText(md: string): string {
  return md
    // Match the opening fence so a fenced example can itself contain code.
    .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[ \t]*\r?$/gm, ' ')
    .replace(/^ {0,3}:{3,}[ \t]*\r?$/gm, ' ')
    .replace(/:+[\w-]+\[([^\]\n]*)\](?:\{[^}\n]*\})?/g, '$1')
    .replace(/^ {0,3}:{2,}[\w-]+(?:\{[^}\n]*\})?[ \t]*\r?$/gm, ' ')
    .replace(/^import .*$/gm, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|-]{1,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 字数：中日韩逐字计，其余按单词计。阅读时间：中文 400 字/分，英文 220 词/分 */
export function readingStats(md: string) {
  const text = toPlainText(md);
  const cjk = (text.match(CJK) ?? []).length;
  const latin = text.replace(CJK, ' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return {
    words: cjk + latin,
    minutes: Math.max(1, Math.ceil(cjk / 400 + latin / 220)),
  };
}

/** YYYY-MM-DD，按 UTC 取值，服务端与浏览器输出一致，避免水合不匹配 */
export function ymd(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d) : d;
  return x.toISOString().slice(0, 10);
}

// Skip repeated queries for empty collections during a static build. Development
// always asks Astro again so the first new file appears without a restart.
let emptyPosts = false;
let emptyMoments = false;

export async function getPosts(): Promise<PostEntry[]> {
  if (emptyPosts) return [];
  const all = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  emptyPosts = import.meta.env.PROD && !all.length;
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** 公开列表使用：不含隐藏文章和外链文章。隐藏文章页面照常生成；外链文章只在首页置顶展示 */
export async function getListedPosts(posts?: PostEntry[]): Promise<PostEntry[]> {
  return (posts ?? await getPosts()).filter((p) => !p.data.hidden && !p.data.external);
}

/** 未加密且没写 description 时，从正文开头截一段作为摘要 */
function excerpt(md: string, max = 110) {
  const text = toPlainText(md.split(/<!--\s*more\s*-->/i)[0]);
  return text.length > max ? text.slice(0, max).trimEnd() + '…' : text;
}

// Reuse expensive body scans only for this static build. Dev edits bypass the cache.
const stats = new Map<string, { body: string; words: number; minutes: number }>();

export function toLite(p: PostEntry): PostLite {
  const body = p.body ?? '';
  let summary = stats.get(p.id);
  if (!summary || summary.body !== body) {
    summary = { body, ...readingStats(body) };
    if (import.meta.env.PROD) stats.set(p.id, summary);
  }
  const { words, minutes } = summary;
  return {
    slug: p.id,
    title: p.data.title,
    // 加密文章的摘要会出现在页面元数据和各处列表，不能公开正文片段或自定义摘要。
    description: p.data.encrypted ? '这篇文章已加密。' : p.data.description || excerpt(p.body ?? ''),
    date: ymd(p.data.date),
    updated: p.data.updated ? ymd(p.data.updated) : undefined,
    category: p.data.category,
    tags: p.data.tags,
    cover: p.data.cover,
    pinned: p.data.pinned,
    weight: p.data.weight,
    home: p.data.home,
    hidden: p.data.hidden,
    encrypted: p.data.encrypted,
    external: p.data.external,
    series: p.data.series,
    seriesOrder: p.data.seriesOrder,
    minutes,
    words,
  };
}

// Keep build-only fields and undisplayed tags out of hydrated islands.
export function postCard(post: PostLite, tagLimit = 2) {
  const { slug, title, description, date, category, cover, pinned, minutes, words, external } = post;
  return {
    slug,
    title,
    description,
    date,
    category,
    cover,
    pinned,
    minutes,
    words,
    tags: post.tags.slice(0, tagLimit),
    ...(external ? { external } : {}),
  };
}

export function groupTaxonomy(posts: PostLite[], type: 'tags' | 'categories') {
  const groups = new Map<string, PostLite[]>();
  for (const post of posts) {
    const names = type === 'tags' ? new Set(post.tags) : [post.category];
    for (const name of names) {
      const group = groups.get(name);
      if (group) group.push(post);
      else groups.set(name, [post]);
    }
  }
  return Array.from(groups, ([name, posts]) => ({ name, posts }));
}

export function countBy(list: string[]): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const k of list) map.set(k, (map.get(k) ?? 0) + 1);
  return [...map].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh'));
}

export async function getMoments() {
  if (emptyMoments) return [];
  const all = await getCollection('moments', ({ data }) => !data.hidden && (import.meta.env.DEV || !data.draft));
  emptyMoments = import.meta.env.PROD && !all.length;
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export function momentLite(m: CollectionEntry<'moments'>): MomentLite {
  return { id: m.id, date: ymd(m.data.date), text: toPlainText(m.body ?? '').slice(0, 90), mood: m.data.mood };
}

/** 相关文章：共同标签 +2，同分类 +1，按得分排序 */
export function relatedPosts(current: PostEntry, all: PostEntry[], limit: number): PostLite[] {
  return all
    .filter((p) => p.id !== current.id)
    .map((p) => ({
      p,
      s: p.data.tags.filter((t) => current.data.tags.includes(t)).length * 2 + Number(p.data.category === current.data.category),
    }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || b.p.data.date.valueOf() - a.p.data.date.valueOf())
    .slice(0, limit)
    .map((x) => toLite(x.p));
}
export interface SeriesGroup {
  name: string;
  posts: PostLite[];
}

/** 把有 series 字段的文章按系列分组，组内按 seriesOrder，其次按发布时间从早到晚 */
export function groupSeries(posts: PostLite[]): SeriesGroup[] {
  const map = new Map<string, PostLite[]>();
  for (const post of posts) {
    if (!post.series) continue;
    const group = map.get(post.series);
    if (group) group.push(post);
    else map.set(post.series, [post]);
  }
  return [...map].map(([name, list]) => ({
    name,
    posts: list.sort((a, b) => (a.seriesOrder ?? Infinity) - (b.seriesOrder ?? Infinity) || a.date.localeCompare(b.date)),
  }));
}

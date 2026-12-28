import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { postId } from '../scripts/content-ids.mjs';
import { uniqueTags, validContentDate } from './lib/content-fields.mjs';

const contentDate = z.custom<string | Date>(validContentDate, '请填写有效的日期或日期时间').pipe(z.coerce.date());

/**
 * 文章 Front Matter 支持以下兼容字段：
 *   published = date，lastmod = updated，image = cover，categories = category，sticky = pinned，comments = comment。
 * 若写了 slug，文章地址就是 /posts/<slug>/。
 */
const posts = defineCollection({
  loader: glob({
    pattern: '**/*.{md,mdx}',
    base: './src/content/posts',
    // 地址优先级：slug > abbrlink（Hexo 的永久链接）> 文件名
    generateId: ({ entry, data }) => postId(entry, data),
  }),
  schema: z
    .object({
      title: z.string(),
      description: z.string().default(''),
      date: contentDate.optional(),
      published: contentDate.optional(),
      updated: contentDate.optional(),
      lastmod: contentDate.optional(),
      slug: z.string().optional(),
      lang: z.string().optional(),

      category: z.string().optional(),
      categories: z.union([z.string(), z.array(z.string())]).optional(),
      tags: z.array(z.string()).default([]).transform(uniqueTags),
      /** 系列名。同名文章组成一个系列，按 seriesOrder（没有则按发布时间）排序 */
      series: z.string().optional(),
      seriesOrder: z.number().optional(),

      /** 封面图（public 下的路径或完整 URL），别名 image。留空则自动生成海报封面 */
      cover: z.string().optional(),
      image: z.string().optional(),
      /** 置顶：首页最大的那张卡。sticky 写数字时，数字越大越靠前 */
      pinned: z.boolean().default(false),
      sticky: z.union([z.boolean(), z.number()]).optional(),
      /** false 时不在首页展示，但归档、搜索、RSS 和直接访问不受影响 */
      home: z.boolean().default(true),
      /** 隐藏：不出现在任何列表、搜索、RSS、站点地图里，但页面仍会生成，知道链接的人可以访问 */
      hidden: z.boolean().default(false),
      /** 草稿：只在开发环境显示 */
      draft: z.boolean().default(false),
      /** 外链文章：作为首页置顶卡片展示并直接打开该地址，不生成站内文章页 */
      external: z.url({ protocol: /^https?$/ }).optional(),

      /** 加密：正文在构建时用密码加密，读者输入密码后在浏览器里解锁 */
      encrypted: z.boolean().default(false),
      password: z.string().optional(),
      passwordHint: z.string().optional(),

      /** 目录、评论、右侧栏、版权声明、随机文章：默认都开启 */
      toc: z.boolean().default(true),
      comment: z.boolean().default(true),
      comments: z.boolean().optional(),
      aside: z.boolean().default(true),
      /** 单篇覆盖侧栏推荐阅读，空数组隐藏此卡片。 */
      sidebarPosts: z.array(z.string()).optional(),
      copyright: z.boolean().default(true),
      random: z.boolean().default(true),
    })
    .superRefine((d, ctx) => {
      if (!d.date && !d.published) ctx.addIssue({ code: 'custom', message: '缺少发布日期：请写 date（或 published）' });
      if (d.encrypted && !d.password) ctx.addIssue({ code: 'custom', message: 'encrypted: true 时必须设置 password' });
    })
    .transform((d) => ({
      ...d,
      date: (d.date ?? d.published) as Date,
      category: d.category ?? (Array.isArray(d.categories) ? d.categories[0] : d.categories) ?? '未分类',
      updated: d.updated ?? d.lastmod,
      cover: d.cover ?? d.image,
      weight: typeof d.sticky === 'number' ? d.sticky : d.pinned || d.sticky ? 1 : 0,
      pinned: d.pinned || !!d.sticky,
      comment: d.comments ?? d.comment,
    })),
});
const moments = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/moments' }),
  schema: z.object({
    date: contentDate,
    /** 草稿只在开发时显示。隐藏说说不进入任何公开列表。 */
    draft: z.boolean().default(false),
    hidden: z.boolean().default(false),
    mood: z.string().optional(),
    images: z.array(z.string()).default([]),
    /** 网易云单曲链接，或自有音频的名称、作者、地址与封面 */
    music: z.union([z.string(), z.object({ name: z.string(), artist: z.string().optional(), url: z.string(), cover: z.string().optional() })]).optional(),
    /** B 站视频的 BV 号，嵌入播放器 */
    bilibili: z.string().optional(),
    /** 播放器加载前的可选占位图，留空使用主题渐变 */
    poster: z.string().optional(),
    link: z.string().optional(),
    location: z.string().optional(),
    /** 兼容旧说说的 likes 字段 */
    likes: z.number().default(0),
    /** 关闭本条说说的回复 */
    comment: z.boolean().default(true),
  }),
});

export const collections = { posts, moments };

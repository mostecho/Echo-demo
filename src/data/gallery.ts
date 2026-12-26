import type { IconKey } from '../config';
import manifest from './photos.json';

/** /gallery 页的设置与内容。enable: false 时不生成页面。 */
export const galleryConfig = {
  enable: true,
  title: '图库',
  description: '用镜头收集的片段。',
  icon: 'images' as IconKey,
  /** 'wall' 沉浸式瀑布流 | 'albums' 按相册分组的普通排列 */
  layout: 'wall' as 'wall' | 'albums',
};

export interface Photo {
  id: string;
  /** 小图 520px（瀑布流缩略图）、中图 1280px（封面与详情）、大图 2400px（高分辨率详情） */
  sm: string;
  md: string;
  lg: string;
  w: number;
  h: number;
  /** 主色，图片加载前用作占位底色 */
  color: string;
  title: string;
  /** 显示在标题下面的小字：作者、来源等 */
  artist: string;
  album: string;
  desc: string;
}

/**
 * 相册数据来自 src/data/photos.json，由 `node scripts/optimize-images.mjs` 生成：
 * 把原图放进非公开的 assets/gallery-originals，运行脚本生成三档 WebP 和清单。
 * 清单里的 title / artist / album / desc 可以直接改，重新运行脚本不会覆盖。
 */
/** 相册简介，key 为 photos.json 里的 album 字段 */
export const ALBUM_DESC: Record<string, string> = {
  山海: '沿途的风景。',
  图形: '日常的设计练习。',
  星空: '从近地轨道到遥远的星云，选自 NASA 影像库。',
};

export function getGallery() {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  const entries: Omit<Photo, 'sm' | 'md' | 'lg'>[] = manifest;
  const photos: Photo[] = entries.map((p) => ({
    id: p.id,
    sm: `${base}/photos/${p.id}-sm.webp`,
    md: `${base}/photos/${p.id}-md.webp`,
    // echo:reuse-md-for-small-images — tell the optimizer this resolver supports shared files.
    lg: `${base}/photos/${p.id}-${p.w <= 1280 ? 'md' : 'lg'}.webp`,
    w: p.w,
    h: p.h,
    color: p.color,
    title: p.title,
    artist: p.artist,
    album: p.album,
    desc: p.desc,
  }));
  const albums = [...new Set(photos.map((p) => p.album))].map((name) => ({
    name,
    desc: ALBUM_DESC[name] ?? '',
    photos: photos.filter((p) => p.album === name),
  }));
  return { photos, albums };
}

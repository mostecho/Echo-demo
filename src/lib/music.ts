export interface MusicTrack {
  name: string;
  artist?: string;
  url: string;
  cover?: string;
}

export function musicURL(value: unknown, base?: string | URL): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return;
  try {
    const url = new URL(value, base);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch { /* Invalid music links fall back to the source card. */ }
}

export function netEaseSongId(href: string): string | undefined {
  const value = musicURL(href);
  if (!value) return;
  const url = new URL(value);
  if (!['music.163.com', 'www.music.163.com', 'y.music.163.com'].includes(url.hostname)) return;
  const route = url.hash.startsWith('#/') ? new URL(url.hash.slice(1), url.origin) : url;
  if (!/^\/(?:m\/)?song\/?$/.test(route.pathname)) return;
  const id = route.searchParams.get('id');
  return id && /^\d{1,20}$/.test(id) ? id : undefined;
}

/** Normalize the Meting response and accept only playable HTTP(S) destinations. */
export function metingTrack(data: unknown): MusicTrack | undefined {
  const item = Array.isArray(data) ? data[0] : undefined;
  if (!item || typeof item !== 'object') return;
  const url = musicURL(item.url);
  if (!url) return;
  return {
    name: typeof item.name === 'string' ? item.name : typeof item.title === 'string' ? item.title : '',
    artist: typeof item.artist === 'string' ? item.artist : typeof item.author === 'string' ? item.author : '',
    url,
    cover: musicURL(item.cover ?? item.pic),
  };
}

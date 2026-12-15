const posterCache = new Map<string, Promise<string | undefined>>();

/** 获取 B 站视频封面。失败时返回 undefined，由页面使用默认卡片背景。 */
export function bilibiliPoster(bvid: string) {
  const id = bvid.trim();
  if (!/^BV[a-zA-Z0-9]{10}$/.test(id)) return Promise.resolve(undefined);
  const cached = posterCache.get(id);
  if (cached) return cached;
  const request = fetch(`https://api.bilibili.com/x/web-interface/view?bvid=${id}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
  }).then(async (response) => {
    if (!response.ok) return undefined;
    const payload = await response.json() as { code?: number; data?: { pic?: string } };
    const cover = payload.code === 0 ? payload.data?.pic : undefined;
    return cover ? cover.replace(/^http:/, 'https:') : undefined;
  }).catch(() => undefined);
  posterCache.set(id, request);
  return request;
}

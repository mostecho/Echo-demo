import { logicalPath, postPath, sitePath } from './paths';

let index: Promise<string[]> | undefined;

async function loadIndex() {
  const response = await fetch(sitePath('/random.json'), { signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw new Error('Random post index unavailable');
  const entries: unknown = await response.json();
  if (!Array.isArray(entries) || !entries.length || !entries.every((id) => typeof id === 'string')) {
    throw new Error('Invalid random post index');
  }
  return entries as string[];
}

export async function randomPost(path: string, fallback: string[], remote: boolean) {
  const current = path.replace(/\/$/, '');
  const entries = remote
    ? await (index ??= loadIndex()).catch(() => {
        index = undefined;
        return fallback;
      })
    : fallback;
  const pool = entries.filter((id) => logicalPath(postPath(id)).replace(/\/$/, '') !== current);
  if (pool.length) return postPath(pool[Math.floor(Math.random() * pool.length)]);
}

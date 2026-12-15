export const fmtWords = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
export const fmtDate = (ymd: string) => ymd.replaceAll('-', '.');

/** 同一个字符串始终得到同一个整数，用来稳定地挑选封面色 */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export { postPath as postHref } from './paths';

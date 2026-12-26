import { getLanguage, translate } from '../lib/i18n';

/* ---------- 分享 ---------- */
let shareReset: number;
document.addEventListener('click', async (e) => {
  const t = e.target as HTMLElement;
  const bar = t.closest<HTMLElement>('[data-share]');
  if (!bar) return;
  const url = bar.dataset.url!;
  if (t.closest('[data-share-copy]')) {
    const label = bar.querySelector<HTMLElement>('[data-share-copy] [data-i18n]');
    if (!label) return;
    let message = '已复制';
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const link = bar.querySelector('[data-permalink]');
      if (link) window.getSelection()?.selectAllChildren(link);
      message = '手动复制';
    }
    label.dataset.i18n = message;
    label.textContent = translate(getLanguage(), message);
    window.clearTimeout(shareReset);
    shareReset = window.setTimeout(() => {
      label.dataset.i18n = '复制链接';
      label.textContent = translate(getLanguage(), '复制链接');
    }, 2000);
  } else if (t.closest('[data-share-native]')) {
    try {
      await navigator.share({ title: bar.dataset.title, url });
    } catch {}
  }
});
export function initShare() {
  const bar = document.querySelector<HTMLElement>('[data-share]');
  if (!bar) return;
  const native = bar.querySelector<HTMLButtonElement>('[data-share-native]');
  if (native) native.hidden = typeof navigator.share !== 'function';
  const qr = bar.querySelector<HTMLElement>('[data-share-qr]');
  if (!qr) return;
  bar.querySelector('#share-wechat')?.addEventListener('toggle', async () => {
    if (!qr.closest(':popover-open') || qr.querySelector('svg')) return;
    try {
      const { renderSVG } = await import('uqr');
      qr.innerHTML = renderSVG(bar.dataset.url!, { border: 4 });
    } catch {
      qr.textContent = translate(getLanguage(), '二维码生成失败，请复制链接分享。');
    }
  });
}

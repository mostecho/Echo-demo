import { acquireScrollLock } from '../lib/scroll';
import { EASE_SPRING, reduced } from '../lib/motion';
import { getLanguage, translate } from '../lib/i18n';

/* ---------- 图片灯箱：从原图位置弹簧放大 ---------- */
// 捕获水合前、懒加载和站内切换后的图片错误。静态封面下方已有主题海报。
function imageUnavailable(image: HTMLImageElement) {
  if (image.matches('[data-static-cover], [data-video-poster]')) {
    image.hidden = true;
  } else if (image.matches('.prose-blog img, .moment-img-wrap img')) {
    const notice = document.createElement('span');
    notice.className = 'image-unavailable';
    notice.dataset.i18n = '图片加载失败';
    notice.textContent = translate(getLanguage(), '图片加载失败');
    if (image.alt) notice.title = image.alt;
    image.replaceWith(notice);
  }
}

document.addEventListener('error', (event) => {
  if (event.target instanceof HTMLImageElement) imageUnavailable(event.target);
}, true);

export function initLightbox() {
  for (const image of document.querySelectorAll<HTMLImageElement>('[data-static-cover], [data-video-poster], .prose-blog img, .moment-img-wrap img')) {
    if (image.complete && !image.naturalWidth) imageUnavailable(image);
  }
  if (document.documentElement.dataset.lightbox !== '1') return;
  document.querySelectorAll<HTMLImageElement>('.prose-blog img, .moment-img-wrap img').forEach((img) => {
    if (img.closest('a, button') || img.matches('[role], [data-no-lightbox]')) return;
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-haspopup', 'dialog');
    if (!img.alt) {
      img.setAttribute('aria-label', translate(getLanguage(), '图片预览'));
      img.dataset.i18nLabel = '图片预览';
    }
    img.dataset.lightboxTrigger = '';
  });
}

function openLightbox(img: HTMLImageElement) {
  if (document.getElementById('lightbox')) return;
  const r = img.getBoundingClientRect();
  const nw = img.naturalWidth || r.width;
  const nh = img.naturalHeight || r.height;
  if (!nw || !nh) return;
  const box = document.createElement('dialog');
  box.id = 'lightbox';
  box.setAttribute('aria-label', translate(getLanguage(), '图片预览'));
  box.dataset.i18nLabel = '图片预览';
  const big = new Image();
  if (img.classList.contains('aw-diagram')) big.classList.add('lightbox-diagram');
  big.src = img.currentSrc || img.src;
  big.alt = img.alt;
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'lightbox-close';
  closeButton.textContent = '×';
  closeButton.setAttribute('aria-label', translate(getLanguage(), '关闭'));
  closeButton.dataset.i18nLabel = '关闭';
  box.append(big, closeButton);
  document.body.append(box);
  const opacity = img.style.opacity;
  const releaseScroll = acquireScrollLock();
  box.showModal();

  // 手机旋转或浏览器工具栏收放时，按灯箱的实际可用区域重新居中。
  const fitImage = () => {
    const width = box.clientWidth;
    const height = box.clientHeight;
    const scale = Math.min(width * 0.92 / nw, height * 0.88 / nh, Math.max(1, r.width / nw));
    const w = nw * scale;
    const h = nh * scale;
    big.style.cssText = `left:${(width - w) / 2}px;top:${(height - h) / 2}px;width:${w}px;height:${h}px`;
    return w;
  };
  let W = fitImage();
  const resize = new ResizeObserver(() => { W = fitImage(); });
  resize.observe(box);
  closeButton.focus({ preventScroll: true });
  img.style.opacity = '0';

  const from = `translate(${r.left + r.width / 2 - innerWidth / 2}px, ${r.top + r.height / 2 - innerHeight / 2}px) scale(${r.width / W})`;
  const anim = big.animate([{ transform: from }, { transform: 'none' }], { duration: reduced() ? 0 : 400, easing: EASE_SPRING, fill: 'both' });
  requestAnimationFrame(() => box.classList.add('open'));

  let closing = false;
  let cleaned = false;
  const cleanup = (restoreFocus = true) => {
    if (cleaned) return;
    cleaned = true;
    resize.disconnect();
    removeEventListener('wheel', close);
    document.removeEventListener('astro:before-swap', beforeSwap);
    anim.cancel();
    img.style.opacity = opacity;
    box.close();
    box.remove();
    releaseScroll();
    if (restoreFocus) {
      // 等待 dialog 退出顶层后，再归还键盘焦点。
      requestAnimationFrame(() => {
        if (img.isConnected && document.activeElement === document.body) img.focus({ preventScroll: true });
      });
    }
  };
  const close = () => {
    if (closing) return;
    closing = true;
    box.classList.remove('open');
    if (reduced()) {
      cleanup();
      return;
    }
    const back = img.getBoundingClientRect();
    const to = `translate(${back.left + back.width / 2 - innerWidth / 2}px, ${back.top + back.height / 2 - innerHeight / 2}px) scale(${back.width / W})`;
    const current = getComputedStyle(big).transform;
    anim.cancel();
    void big.animate([{ transform: current }, { transform: to }], { duration: 300, easing: EASE_SPRING, fill: 'both' })
      .finished.then(() => cleanup(), () => cleanup());
  };
  const beforeSwap = () => cleanup(false);
  box.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  box.addEventListener('click', close);
  addEventListener('wheel', close, { passive: true });
  document.addEventListener('astro:before-swap', beforeSwap);
}

document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t instanceof HTMLImageElement && t.hasAttribute('data-lightbox-trigger')) openLightbox(t);
});
document.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLImageElement && e.target.hasAttribute('data-lightbox-trigger') && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    openLightbox(e.target);
  }
});

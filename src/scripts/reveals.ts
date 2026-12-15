import { reduced } from '../lib/motion';

let observer: IntersectionObserver | undefined;
const counters = new Map<HTMLElement, () => void>();

function countUp(node: HTMLElement) {
  const original = node.textContent ?? '';
  const match = /^(\d+)(\.\d+)?(k?)$/.exec(original);
  if (!match || node.childElementCount || counters.has(node)) return;
  const [, integer, decimal, unit] = match;
  const end = Number(integer + (decimal ?? ''));
  if (!end) return;
  const start = performance.now();
  let frame = 0;
  const finish = () => {
    cancelAnimationFrame(frame);
    delete node.dataset.counting;
    counters.delete(node);
  };
  const tick = (now: number) => {
    const progress = Math.max(0, (now - start) / 540);
    if (progress >= 1 || !node.isConnected) return finish();
    const value = end * (1 - (1 - progress) ** 3);
    const text = value.toFixed(decimal ? 1 : 0).padStart(original.length - unit.length, '0') + unit;
    if (node.dataset.counting !== text) node.dataset.counting = text;
    frame = requestAnimationFrame(tick);
  };
  counters.set(node, finish);
  frame = requestAnimationFrame(tick);
}

function stopReveals() {
  observer?.disconnect();
  observer = undefined;
  for (const finish of counters.values()) finish();
}
document.addEventListener('astro:before-swap', stopReveals);

/** 元素默认可见。只在进入视口后播放一次，跳锚点或返回历史页时保留原位置。 */
export function initReveals(entering: boolean) {
  stopReveals();
  const { nav } = document.documentElement.dataset;
  if (reduced() || !('IntersectionObserver' in window)) return;
  const first = entering && !nav && !location.hash && scrollY < 10;
  const targets = document.querySelectorAll<HTMLElement>('main .rise, main [data-reveal], main [data-counter]');
  const limit = innerWidth < 768 ? 4 : 10;
  let initial = true;
  observer = new IntersectionObserver((entries, current) => {
    if (observer !== current || reduced()) return;
    let animated = 0;
    for (const entry of entries) {
      const node = entry.target as HTMLElement;
      if (initial && entry.boundingClientRect.bottom < 0) current.unobserve(node);
      if (!entry.isIntersecting) continue;
      current.unobserve(node);
      if ((initial && !first) || document.hidden) continue;
      if (node.hasAttribute('data-counter')) {
        countUp(node);
        continue;
      }
      if (entry.boundingClientRect.height > innerHeight * 1.6 || animated++ >= limit) continue;
      node.dataset.revealed = initial && first ? 'first' : 'scroll';
    }
    initial = false;
  });
  for (const target of targets) {
    if (!target.hasAttribute('data-revealed')) observer.observe(target);
  }
}

// 只增强实际完成加载的缩略图，封面首图直接显示。
document.addEventListener('load', event => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || reduced() || image.loading !== 'lazy') return;
  if (!image.matches('.wall-img, .moment-img, [data-post-cover] img')) return;
  const box = image.getBoundingClientRect();
  if (box.bottom <= 0 || box.top >= innerHeight) return;
  image.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 230, easing: 'ease-out' });
}, true);

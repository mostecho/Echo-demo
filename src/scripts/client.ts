import Lenis from 'lenis';
import {
  swapFunctions,
  type TransitionBeforePreparationEvent,
  type TransitionBeforeSwapEvent,
} from 'astro:transitions/client';
import { onPage } from '../lib/page';
import { initReveals } from './reveals';
import { reduced, motionChange } from '../lib/motion';
import { initVisitMetrics } from './visits';
import { updateLanguage } from './language';
import { initLightbox } from './lightbox';
import { initCode } from './code-blocks';
import { initShare } from './share';

declare global {
  interface Window {
    __lenis?: Lenis;
  }
}

const lenis = () => window.__lenis;

/* ---------- Lenis：全局阻尼滚动 ---------- */
function initLenis() {
  if (reduced() || document.documentElement.dataset.smooth === '0') {
    if (lenis()?.isStopped) document.documentElement.style.overflow = 'hidden';
    lenis()?.destroy();
    delete window.__lenis;
    return;
  }
  if (lenis()) return;
  window.__lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, autoRaf: true });
}

function scrollToEl(el: Element) {
  const top = el.getBoundingClientRect().top + scrollY - 96;
  if (lenis()) lenis()!.scrollTo(top, { duration: 1.1 });
  else scrollTo({ top });
}

function modified(e: MouseEvent) {
  return e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey;
}
/* ---------- 阅读进度 ---------- */
let progressBar: HTMLElement | null = null;
let article: HTMLElement | null = null;
function updateProgress() {
  if (!progressBar || !article) return;
  const rect = article.getBoundingClientRect();
  const total = rect.height - innerHeight * 0.55;
  const value = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
  progressBar.style.transform = `scaleX(${value})`;
}

/* ---------- 目录高亮 + 弹簧指示条 ---------- */
let syncToc: ((refresh?: boolean) => void) | undefined;
function initToc() {
  syncToc = undefined;
  const toc = document.querySelector<HTMLElement>('.toc');
  if (!toc) return;
  const links = [...toc.querySelectorAll<HTMLAnchorElement>('a[data-id]')];
  const bar = toc.querySelector<HTMLElement>('.toc-bar');
  const heads = links.map((l) => document.getElementById(l.dataset.id!)).filter(Boolean) as HTMLElement[];
  const set = (id: string) => {
    const cur = links.find((link) => link.dataset.id === id);
    if (!cur) return;
    for (const link of links) {
      link.classList.toggle('active', link === cur);
      if (link === cur) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (toc.closest('details:not([open])') || !toc.clientHeight) return;
    const top = cur.offsetTop;
    const bottom = top + cur.offsetHeight;
    if (bar) {
      bar.style.top = `${top}px`;
      bar.style.height = `${cur.offsetHeight}px`;
    }
    // Only scroll the list. scrollIntoView would also move the article.
    if (top < toc.scrollTop || bottom > toc.scrollTop + toc.clientHeight) {
      toc.scrollTop = top - (toc.clientHeight - cur.offsetHeight) / 2;
    }
  };
  if (!heads.length) return;
  let active = '';
  let line = 0;
  syncToc = (refresh = false) => {
    // Match the browser's anchor offset, including both scroll padding and margin.
    if (refresh) {
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const margin = parseFloat(getComputedStyle(heads[0]).scrollMarginTop) || 0;
      line = padding + margin + 1;
    }
    let low = 0;
    let high = heads.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (heads[mid].getBoundingClientRect().top <= line) low = mid + 1;
      else high = mid;
    }
    const id = heads[Math.max(0, low - 1)].id;
    if (refresh || active !== id) set(id);
    active = id;
  };
  toc.closest('details')?.addEventListener('toggle', () => syncToc?.(true));
  syncToc(true);
}

// Touch screens do not consistently apply :active during a long press.
// Capture ends on both release and scroll cancellation, without blocking scrolling.
document.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' || !event.isPrimary || !(event.target instanceof Element)) return;
  const spoiler = event.target.closest<HTMLElement>('[data-aw-spoiler]');
  if (!spoiler) return;
  spoiler.setPointerCapture(event.pointerId);
  spoiler.dataset.awPress = '';
  spoiler.addEventListener('lostpointercapture', () => delete spoiler.dataset.awPress, { once: true });
});

/* ---------- 专注阅读（熄灯） ---------- */
const root = document.documentElement;
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-focus-toggle]')) root.classList.toggle('focus');
  else if (t.closest('#focus-exit')) root.classList.remove('focus');
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') root.classList.remove('focus');
});

/* ---------- 页脚：运行天数 ---------- */
function updateRuntime() {
  const el = document.querySelector<HTMLElement>('[data-runtime]');
  if (!el) return;
  const days = Math.max(0, Math.floor((Date.now() - new Date(el.dataset.runtime!).valueOf()) / 86400000));
  el.dataset.i18nArgs = JSON.stringify({ count: days });
}
/* ---------- 返回按钮：先于 ClientRouter 的普通链接处理 ---------- */
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.('[data-back]');
  if (!a || modified(e)) return;
  const referrer = document.referrer ? new URL(document.referrer) : null;
  const cameFromSite = history.length > 1 && referrer?.origin === location.origin && referrer.pathname !== location.pathname;
  if ((history.state?.index ?? 0) > 0 || cameFromSite) {
    e.preventDefault();
    history.back();
  }
}, true);

/* ---------- 页面切换 ---------- */
document.addEventListener('astro:before-preparation', (event) => {
  const navigation = event as TransitionBeforePreparationEvent;
  const load = navigation.loader;
  navigation.loader = async () => {
    await load();
    // Prepare detached code blocks before the browser freezes the old page.
    if (!navigation.signal.aborted && !navigation.defaultPrevented) initCode(navigation.newDocument);
    if (navigation.signal.aborted || navigation.defaultPrevented || reduced() || document.hidden) return;
    const main = document.querySelector('main');
    const nextMain = navigation.newDocument.querySelector('main');
    if (!main || !nextMain) return;

    const shared =
      typeof document.startViewTransition === 'function' && CSS.supports('view-transition-name: post-cover');
    const hero = nextMain.querySelector<HTMLElement>('[data-post-hero]');
    const card = navigation.sourceElement?.closest<HTMLElement>('[data-post-card]');
    const leaving = main.querySelector<HTMLElement>('[data-post-hero]');
    const back = navigation.navigationType === 'traverse' && navigation.direction === 'back';
    if (navigation.to.hash) return;

    // 标记一对元素，避免重复文章和轮播背面的卡片抢占同一个过渡名称。
    const pair = (from: HTMLElement, to: HTMLElement) => {
      from.dataset.postOpen = 'from';
      to.dataset.postOpen = 'to';
      navigation.signal.addEventListener('abort', () => delete from.dataset.postOpen, { once: true });
    };
    if (hero && navigation.navigationType !== 'traverse') {
      if (shared && card?.isConnected) pair(card, hero);
      else hero.dataset.postEnter = '';
      return;
    }
    if (shared && back && leaving && leaving.getBoundingClientRect().bottom > 0) {
      const href = CSS.escape(navigation.from.pathname);
      const link = nextMain.querySelector(`[data-post-card] > a[href="${href}"]`);
      const target = link?.closest<HTMLElement>('[data-post-card]');
      // 搜索条件、分页和列表视图由 React 恢复，静态 HTML 中的位置尚不可靠。
      const results = target?.closest<HTMLElement>('[data-results-view]');
      let sameLayout = true;
      if (results) {
        const params = navigation.to.searchParams;
        sameLayout = !params.has('page') && !params.has('category');
        try {
          const view = localStorage.getItem('posts-view');
          if (view && view !== results.dataset.resultsView) sameLayout = false;
        } catch {}
      }
      if (target && sameLayout && !target.closest('[inert]')) {
        pair(leaving, target);
        return;
      }
    }
    // 独立捕获进出两页，避免不同页面高度和滚动位置触发整页缩放。
    if (shared) {
      main.dataset.route = 'out';
      nextMain.dataset.route = 'in';
      navigation.signal.addEventListener('abort', () => delete main.dataset.route, { once: true });
    } else {
      nextMain.dataset.routeEnter = '';
    }
  };
});

document.addEventListener('astro:before-swap', (event) => {
  const navigation = event as TransitionBeforeSwapEvent;
  const { newDocument, viewTransition, navigationType } = navigation;
  const shell = document.querySelector('[data-page-shell]');
  const nextShell = newDocument.querySelector('[data-page-shell]');
  if (shell && nextShell) {
    // 让导航及其玻璃背景始终留在同一父节点，避免重挂载时闪烁。
    navigation.swap = () => {
      swapFunctions.deselectScripts(newDocument);
      swapFunctions.swapRootAttributes(newDocument);
      swapFunctions.swapHeadElements(newDocument);
      const restoreFocus = swapFunctions.saveFocus();
      swapFunctions.swapBodyElement(nextShell, shell);
      restoreFocus();
    };
  }
  void viewTransition.ready.catch(() => {});
  const hero = newDocument.querySelector<HTMLElement>('[data-post-open]');
  const incoming = newDocument.querySelector<HTMLElement>('main[data-route="in"]');
  if (hero || incoming) {
    const clear = () => {
      if (hero) delete hero.dataset.postOpen;
      if (incoming?.dataset.route === 'in') delete incoming.dataset.route;
    };
    void viewTransition.finished.then(clear, clear);
  } else {
    viewTransition.skipTransition();
  }
  newDocument.documentElement.dataset.nav = navigationType === 'traverse' ? 'history' : '1';
});
/* ---------- 悬浮按钮：返回顶部 / 跳到评论 ---------- */
// Resolve the current page's controls once, not on every scroll frame.
let topButton: HTMLButtonElement | null = null;
let commentButton: HTMLButtonElement | null = null;

function initFab() {
  topButton = document.querySelector('#fab [data-fab="top"]');
  commentButton = document.querySelector('#fab [data-fab="comment"]');
  if (commentButton) commentButton.hidden = !document.getElementById('comments');
  updateFab();
}

function toggleFab(button: HTMLButtonElement | null, show: boolean) {
  if (!button) return;
  const available = show || document.activeElement === button;
  if (button.inert === !available && button.classList.contains('show') === available) return;
  button.inert = !available;
  button.classList.toggle('show', available);
}

function updateFab() {
  toggleFab(topButton, scrollY > innerHeight * 0.8);
  if (commentButton && !commentButton.hidden) toggleFab(commentButton, scrollY > innerHeight * 0.4);
}

function refreshReadingPosition() {
  syncToc?.(true);
  updateProgress();
  updateFab();
}
addEventListener('pageshow', refreshReadingPosition);
addEventListener('resize', refreshReadingPosition);
let scrollFrame = 0;
addEventListener('scroll', () => {
  // Safari 暂停后台标签页的动画帧时，锚点跳转仍会触发滚动事件。
  if (document.hidden) syncToc?.();
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    syncToc?.();
    updateProgress();
    updateFab();
  });
}, { passive: true });
document.addEventListener('focusout', () => queueMicrotask(updateFab));
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest?.('[data-fab]') as HTMLElement | null;
  if (!b) return;
  const el = b.dataset.fab === 'top' ? document.querySelector<HTMLElement>('main') : document.getElementById('comments');
  if (!el) return;
  if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
  el.focus({ preventScroll: true });
  if (b.dataset.fab === 'top') lenis() ? lenis()!.scrollTo(0, { duration: 1.2 }) : scrollTo({ top: 0, behavior: reduced() ? 'instant' : 'smooth' });
  else scrollToEl(el);
});

/* ---------- 公告：关闭后按 id 记忆 ---------- */
function initAnnouncement() {
  const el = document.getElementById('announcement');
  if (!el?.querySelector('[data-dismiss]')) return;
  const key = `ann:${el.dataset.id}`;
  try { if (localStorage.getItem(key)) el.remove(); } catch { /* storage unavailable */ }
}
document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest?.('#announcement [data-dismiss]')?.closest<HTMLElement>('#announcement');
  if (!el) return;
  try {
    localStorage.setItem(`ann:${el.dataset.id}`, '1');
  } catch {}
  el.remove();
});

function initWidgets(scope: ParentNode) {
  if (!scope.querySelector('[data-aw-tabs], [data-aw-render]:not([data-aw-render="mermaid"]), .aw-audio, .aw-bubble, .aw-typeit')) return;
  void import('./article-widgets').then(({ initArticleWidgets }) => {
    if (scope instanceof Node && scope.isConnected) initArticleWidgets(scope);
  }).catch(() => { /* 静态内容、源码及外链仍可访问。 */ });
}

/* ---------- 加密文章：浏览器里用 WebCrypto 解锁 ---------- */
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function decrypt(p: { salt: string; iv: string; data: string; iter: number }, password: string) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(p.salt), iterations: p.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(p.iv) }, key, b64(p.data));
  return new TextDecoder().decode(buf);
}
// 用捕获阶段抢在 ClientRouter 之前处理，否则路由会把表单当成页面跳转去请求
document.addEventListener(
  'submit',
  async (e) => {
  const form = (e.target as HTMLElement).closest<HTMLFormElement>('[data-enc-form]');
  if (!form) return;
  e.preventDefault();
  e.stopPropagation();
  const host = form.parentElement as HTMLElement;
  const msg = form.querySelector<HTMLElement>('[data-enc-msg]')!;
  const pass = (form.elements.namedItem('password') as HTMLInputElement).value;
  try {
    host.innerHTML = await decrypt(JSON.parse(host.dataset.enc!), pass);
    initCode();
    initLightbox();
    initToc();
    initWidgets(host);
  } catch {
    form.removeAttribute('data-wrong');
    void form.offsetWidth;
    form.setAttribute('data-wrong', '');
    msg.textContent = form.dataset.wrongText || '密码不对，再试一次';
  }
  },
  true,
);

/* ---------- 统计 ---------- */
let pageCount = 0;
function trackPageview() {
  // 首次加载由各统计脚本自己记录，之后的站内切换需要手动补一次
  if (pageCount++ === 0) return;
  const kind = document.body.dataset.analytics;
  const analytics = window as Window & {
    gtag?: (event: string, name: string, fields: { page_path: string; page_title: string }) => void;
    _hmt?: string[][];
  };
  if (kind === 'ga4')
    analytics.gtag?.('event', 'page_view', { page_path: location.pathname, page_title: document.title });
  else if (kind === 'baidu') analytics._hmt?.push(['_trackPageview', location.pathname + location.search]);
}
/* ---------- 生命周期 ---------- */
initLenis();
document.addEventListener(motionChange, () => {
  initLenis();
  if (reduced()) {
    document.querySelectorAll('[data-revealed]').forEach(node => node.removeAttribute('data-revealed'));
    document.querySelector('main')?.removeAttribute('data-route-enter');
    document.querySelector('[data-post-enter]')?.removeAttribute('data-post-enter');
  }
  initReveals(false);
});

document.addEventListener('astro:after-swap', () => {
  if (window.__lenis) root.classList.add('lenis', 'lenis-smooth');
  // Astro has already applied scroll restoration or scrolled to the destination.
  lenis()?.reset();
});

let initializedMain: HTMLElement | null;
onPage(() => {
  const main = document.querySelector('main');
  if (initializedMain === main) return;
  initializedMain = main;
  updateRuntime();
  updateLanguage();
  initFab();
  initAnnouncement();
  initReveals(true);
  initShare();
  initVisitMetrics(document.body);
  trackPageview();
  initCode();
  initLightbox();
  initToc();
  progressBar = document.getElementById('progress');
  article = document.querySelector('[data-article]');
  const widgets = article ?? main?.querySelector('[data-moments]');
  if (widgets) initWidgets(widgets);
  updateProgress();
  // Do not override the browser's anchor or history position.
});

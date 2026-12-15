import Lenis from 'lenis';
import { swapFunctions, type TransitionBeforePreparationEvent, type TransitionBeforeSwapEvent } from 'astro:transitions/client';
import { onPage } from '../lib/page';
import { acquireScrollLock } from '../lib/scroll';
import { initReveals } from './reveals';
import { EASE_SPRING, reduced, motionChange } from '../lib/motion';
import { initVisitMetrics } from './visits';
import { getLanguage, translate } from '../lib/i18n';
import { updateLanguage } from './language';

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
let tocObserver: IntersectionObserver | null = null;
function initToc() {
  tocObserver?.disconnect();
  const toc = document.querySelector<HTMLElement>('.toc');
  if (!toc || !('IntersectionObserver' in window)) return;
  const links = [...toc.querySelectorAll<HTMLAnchorElement>('a[data-id]')];
  const bar = toc.querySelector<HTMLElement>('.toc-bar');
  const heads = links.map((l) => document.getElementById(l.dataset.id!)).filter(Boolean) as HTMLElement[];
  const set = (id: string) => {
    links.forEach((l) => l.classList.toggle('active', l.dataset.id === id));
    const cur = links.find((l) => l.dataset.id === id);
    if (cur && bar) {
      bar.style.top = `${cur.offsetTop}px`;
      bar.style.height = `${cur.offsetHeight}px`;
    }
  };
  const visible = new Set<string>();
  tocObserver = new IntersectionObserver(
    (entries) => {
      for (const en of entries) en.isIntersecting ? visible.add(en.target.id) : visible.delete(en.target.id);
      const first = heads.find((h) => visible.has(h.id));
      if (first) set(first.id);
    },
    { rootMargin: '-96px 0px -68% 0px' },
  );
  heads.forEach((h) => tocObserver!.observe(h));
  if (heads[0]) set(heads[0].id);
}

/* ---------- 代码块：语言标签 + 复制 ---------- */
const COPY = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
const DONE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
function initCode(scope: ParentNode = document) {
  scope.querySelectorAll<HTMLElement>('.prose-blog pre.astro-code').forEach((pre) => {
    if (pre.parentElement?.classList.contains('code-block')) return;
    const wrap = document.createElement('div');
    wrap.className = 'code-block';
    const head = document.createElement('div');
    head.className = 'code-head';
    const lang = document.createElement('span');
    lang.textContent = pre.dataset.language && pre.dataset.language !== 'plaintext' ? pre.dataset.language : 'text';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy';
    btn.ariaLabel = '复制代码';
    btn.innerHTML = COPY;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre.querySelector('code')?.textContent ?? pre.textContent ?? '');
        btn.innerHTML = DONE;
        setTimeout(() => (btn.innerHTML = COPY), 1600);
      } catch {}
    });
    head.append(lang, btn);
    pre.replaceWith(wrap);
    wrap.append(head, pre);
  });
}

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

function initLightbox() {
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
  const fit = Math.min((innerWidth * 0.92) / nw, (innerHeight * 0.88) / nh);
  const scale = Math.min(fit, Math.max(1, r.width / nw));
  const W = nw * scale;
  const H = nh * scale;

  const box = document.createElement('dialog');
  box.id = 'lightbox';
  box.setAttribute('aria-label', translate(getLanguage(), '图片预览'));
  box.dataset.i18nLabel = '图片预览';
  const big = new Image();
  big.src = img.currentSrc || img.src;
  big.alt = img.alt;
  big.style.cssText = `left:${(innerWidth - W) / 2}px;top:${(innerHeight - H) / 2}px;width:${W}px;height:${H}px`;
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
    if (navigation.signal.aborted || navigation.defaultPrevented || reduced() || document.hidden) return;
    const main = document.querySelector('main');
    const nextMain = navigation.newDocument.querySelector('main');
    if (!main || !nextMain) return;

    const shared = typeof document.startViewTransition === 'function' && CSS.supports('view-transition-name: post-cover');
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
  // 代码工具栏会增加正文高度，需要在恢复阅读位置前插入。
  initCode(newDocument);
});
/* ---------- 悬浮按钮：返回顶部 / 跳到评论 ---------- */
function updateFab() {
  const fab = document.getElementById('fab');
  if (!fab) return;
  const toggle = (name: string, show: boolean) => {
    const button = fab.querySelector<HTMLButtonElement>(`[data-fab="${name}"]`);
    if (!button) return;
    const available = show || document.activeElement === button;
    button.inert = !available;
    button.classList.toggle('show', available);
  };
  const hasComments = !!document.getElementById('comments');
  const comment = fab.querySelector<HTMLButtonElement>('[data-fab="comment"]');
  if (comment) comment.hidden = !hasComments;
  toggle('top', scrollY > innerHeight * 0.8);
  toggle('comment', hasComments && scrollY > innerHeight * 0.4);
}
let scrollFrame = 0;
addEventListener('scroll', () => {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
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
  if (!el) return;
  const key = `ann:${el.dataset.id}`;
  try { if (localStorage.getItem(key)) el.remove(); } catch { /* storage unavailable */ }
}
document.addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest?.('[data-dismiss]')) return;
  const el = document.getElementById('announcement');
  if (!el) return;
  try {
    localStorage.setItem(`ann:${el.dataset.id}`, '1');
  } catch {}
  el.remove();
});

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
function initShare() {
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

function initWidgets(scope: ParentNode) {
  if (!scope.querySelector('[data-aw-tabs], [data-aw-render], [data-aw-embed], [data-aw-spoiler]')) return;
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
  if (kind === 'ga4') (window as any).gtag?.('event', 'page_view', { page_path: location.pathname, page_title: document.title });
  else if (kind === 'baidu') (window as any)._hmt?.push(['_trackPageview', location.pathname + location.search]);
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
  updateFab();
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

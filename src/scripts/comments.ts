/** Twikoo client shared by article comments and moment replies. */
import { getLanguage, translate } from '../lib/i18n';

export interface CommentCtx {
  cfg: { envId: string; region?: string };
}

interface Twikoo {
  init(options: { envId: string; region?: string; el: string; path: string; lang: string }): Promise<unknown>;
  getCommentsCount(options: { envId: string; region?: string; urls: string[]; includeReply: boolean }): Promise<{ url: string; count: number }[]>;
}

let clientReady: Promise<Twikoo> | undefined;
function loadTwikoo() {
  clientReady ??= import('twikoo/dist/twikoo.nocss.js')
    .then((module) => {
      const candidates = [module, module.default, module.default?.default];
      const client = candidates.find((candidate) => typeof candidate?.init === 'function');
      if (!client) throw new Error('Twikoo client API unavailable');
      return client as Twikoo;
    })
    .catch((error) => {
      clientReady = undefined;
      throw error;
    });
  return clientReady;
}

let baseStyles: HTMLStyleElement | undefined;
async function loadCommentStyles(signal: AbortSignal) {
  if (!baseStyles) {
    const { default: css } = await import('twikoo/dist/twikoo.css?raw');
    if (!baseStyles) {
      baseStyles = document.createElement('style');
      baseStyles.textContent = `@layer twikoo { ${css} }`;
    }
  }
  // ClientRouter replaces the head. Reattach the base styles before mounting each editor.
  if (!signal.aborted && !baseStyles.isConnected) document.head.append(baseStyles);
}

interface TwikooComponent extends HTMLElement {
  __vue__?: {
    $twikoo: { path: string };
    $refs: { owo?: HTMLElement };
    $once(event: string, callback: () => void): void;
    $on(event: string, callback: () => void): void;
    $off(event: string, callback: () => void): void;
  };
}

/** 发送成功或取消时，先把借出的编辑器交回 Vue，再由它更新评论树。 */
export function onEditorDone(editor: TwikooComponent, finish: () => void) {
  const vm = editor.__vue__;
  vm?.$on('load', finish);
  vm?.$on('cancel', finish);
  return () => {
    vm?.$off('load', finish);
    vm?.$off('cancel', finish);
  };
}

function prepareTwikoo(holder: HTMLElement, path: string, signal: AbortSignal) {
  const upload = '.tk-submit-action-icon:has(+ input[type="file"])';
  const editors = new WeakSet<HTMLElement>();
  const prepare = () => {
    const language = getLanguage();
    // Twikoo 1.7.7 把配置写在 Vue 原型上。每个说说的列表、主编辑器和
    // 动态插入的嵌套编辑器都要保存自己的路径，避免最后一次初始化覆盖它。
    for (const node of holder.querySelectorAll<TwikooComponent>('.tk-comments, .tk-submit')) {
      const vue = node.__vue__;
      if (!vue || editors.has(node)) continue;
      editors.add(node);
      vue.$twikoo = { ...vue.$twikoo, path };
      // 销毁后让迟到的表情请求写入离线节点，避免误用下一页的编辑器。
      if (!vue.$refs.owo) continue;
      vue.$once('hook:destroyed', () => { vue.$refs.owo = document.createElement('div'); });
    }
    for (const trigger of holder.querySelectorAll<HTMLElement>(upload)) {
      if (trigger.hasAttribute('role')) continue;
      trigger.setAttribute('role', 'button');
      trigger.setAttribute('aria-label', translate(language, '上传图片'));
      trigger.dataset.i18nLabel = '上传图片';
      trigger.tabIndex = 0;
    }
    for (const trigger of holder.querySelectorAll<HTMLElement>('.OwO-logo:not([role])')) {
      trigger.setAttribute('role', 'button');
      trigger.setAttribute('aria-label', translate(language, '选择表情'));
      trigger.dataset.i18nLabel = '选择表情';
      trigger.tabIndex = 0;
    }
    for (const item of holder.querySelectorAll<HTMLElement>('.OwO-items-show .OwO-item:not([role])')) {
      item.setAttribute('role', 'button');
      item.setAttribute('aria-label', item.title || item.textContent?.trim() || translate(language, '插入表情'));
      item.tabIndex = 0;
    }
    for (const trigger of holder.querySelectorAll<HTMLElement>('.OwO-logo')) {
      trigger.setAttribute('aria-expanded', String(!!trigger.closest('.OwO-open')));
    }
  };
  const observer = new MutationObserver(prepare);
  observer.observe(holder, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  holder.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    if ((event.key === 'Enter' || event.key === ' ') && target.matches(`.OwO-logo, .OwO-item, ${upload}`)) {
      event.preventDefault();
      target.click();
    }
    if (event.key === 'Escape') {
      const trigger = target.closest('.OwO-open')?.querySelector<HTMLElement>('.OwO-logo');
      if (trigger) {
        event.stopPropagation();
        trigger.click();
        trigger.focus({ preventScroll: true });
      }
    }
  }, { signal });
  prepare();
}

let nextRoot = 0;
const mounts = new WeakMap<HTMLElement, AbortController>();

export async function mountComments(holder: HTMLElement, { cfg }: CommentCtx, path: string, signal?: AbortSignal) {
  if (signal?.aborted || !holder.isConnected) return;
  mounts.get(holder)?.abort();
  const controller = new AbortController();
  mounts.set(holder, controller);
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  const root = document.createElement('div');
  root.id = 'tk-' + ++nextRoot;
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = translate(getLanguage(), '评论加载中…');
  holder.replaceChildren(status, root);
  const active = () => !controller.signal.aborted && holder.isConnected;
  controller.signal.addEventListener('abort', () => {
    signal?.removeEventListener('abort', abort);
    const vue = (holder.querySelector('.twikoo') as (HTMLElement & { __vue__?: { $destroy(): void } }) | null)?.__vue__;
    vue?.$destroy();
    holder.replaceChildren();
  }, { once: true });

  try {
    const [twikoo] = await Promise.all([loadTwikoo(), loadCommentStyles(controller.signal)]);
    if (!active()) return;
    prepareTwikoo(holder.closest<HTMLElement>('[data-moment-replies]') ?? holder, path, controller.signal);
    await twikoo.init({ envId: cfg.envId, region: cfg.region || undefined, el: '#' + root.id, path, lang: getLanguage() });
    if (active()) status.remove();
  } catch (error) {
    if (!active()) return;
    console.error('[comments] Twikoo', error);
    controller.abort();
    status.textContent = translate(getLanguage(), '评论加载失败，请刷新后重试。');
    status.dataset.commentError = '';
    holder.append(status);
  }
}

export async function commentCounts({ cfg }: CommentCtx, paths: string[], signal?: AbortSignal): Promise<Record<string, number> | null> {
  if (!paths.length || signal?.aborted) return null;
  try {
    const twikoo = await loadTwikoo();
    if (signal?.aborted) return null;
    const response = await twikoo.getCommentsCount({ envId: cfg.envId, region: cfg.region || undefined, urls: paths, includeReply: true });
    return signal?.aborted ? null : Object.fromEntries(response.map(({ url, count }) => [url, count]));
  } catch { return null; }
}

/* ---------- 代码块：语言标签 + 复制 ---------- */
const COPY = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
const DONE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
export function initCode(scope: ParentNode = document) {
  scope.querySelectorAll<HTMLElement>('.prose-blog pre.astro-code').forEach((pre) => {
    if (pre.parentElement?.classList.contains('code-block')) return;
    // Shiki emits one direct child per unwrapped line. Reserve the same height
    // while the browser skips layout and paint for offscreen token spans.
    const code = pre.firstElementChild;
    if (code?.matches('code') && code.childElementCount >= 12 && code.firstElementChild?.matches('.line')) {
      pre.style.setProperty('--code-lines', String(code.childElementCount));
      pre.classList.add('code-deferred');
    }
    const wrap = document.createElement('div');
    wrap.className = 'code-block';
    const head = document.createElement('div');
    head.className = 'code-head';
    const lang = document.createElement('span');
    const label = pre.dataset.language && pre.dataset.language !== 'plaintext' ? pre.dataset.language : 'text';
    lang.textContent = label;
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
      } catch {
        // Insecure origins and denied clipboard permissions still allow manual copying.
        window.getSelection()?.selectAllChildren(pre.querySelector('code') ?? pre);
        lang.textContent = '已选中，请手动复制';
        setTimeout(() => (lang.textContent = label), 3000);
      }
    });
    head.append(lang, btn);
    pre.replaceWith(wrap);
    wrap.append(head, pre);
  });
}

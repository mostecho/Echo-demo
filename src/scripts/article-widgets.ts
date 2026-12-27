import { initInlineAudio } from './inline-audio';
import { chartConfig } from '../../scripts/remark-article-widgets.mjs';

// Browsers cache rejected module imports. Only a later click should request the alternate URL.
function renderer<T>(load: () => Promise<T>, retry: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  return () => {
    if (pending) return pending;
    if (navigator.onLine === false) throw new TypeError('Offline');
    pending = load().catch((error) => {
      pending = undefined;
      load = retry;
      throw error;
    });
    return pending;
  };
}

const loadChart = renderer(() => import('chart.js/auto'), () => import('chart.js/auto?retry'));
const loadScore = renderer(
  () => import('abcjs/src/api/abc_tunebook_svg.js'),
  () => import('abcjs/src/api/abc_tunebook_svg.js?retry'),
);

let widgetId = 0;
const initialized = new WeakSet<Element>();
const charts = new Map<HTMLElement, import('chart.js').Chart>();
let chartTheme: MutationObserver | undefined;

function syncChartTheme(Chart: typeof import('chart.js').Chart) {
  const dark = document.documentElement.dataset.theme === 'dark';
  // Defaults keep per-chart color choices intact.
  Chart.defaults.color = dark ? '#dddde4' : '#484952';
  Chart.defaults.borderColor = dark ? 'rgba(255,255,255,0.14)' : 'rgba(25,25,35,0.12)';
}

document.addEventListener('astro:after-swap', () => {
  reveals?.disconnect();
  upcoming?.disconnect();
  for (const [widget, chart] of charts) {
    if (widget.isConnected) continue;
    chart.destroy();
    charts.delete(widget);
  }
  if (!charts.size) chartTheme?.disconnect();
});

function initTabs(tabs: HTMLElement) {
  const panels = Array.from(tabs.querySelectorAll<HTMLElement>(':scope > [data-aw-panel]'));
  if (!panels.length) return;
  const list = document.createElement('div');
  list.className = 'aw-tab-list';
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', tabs.getAttribute('aria-label') || '标签页');

  const id = `article-tabs-${++widgetId}`;
  const buttons = panels.map((panel, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = `${id}-tab-${index}`;
    button.textContent = panel.dataset.awPanel!;
    button.setAttribute('role', 'tab');
    panel.id = `${id}-panel-${index}`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', button.id);
    panel.tabIndex = 0;
    button.setAttribute('aria-controls', panel.id);
    list.append(button);
    return button;
  });

  function activate(target: number) {
    for (const [index, button] of buttons.entries()) {
      const selected = index === target;
      button.tabIndex = selected ? 0 : -1;
      button.setAttribute('aria-selected', String(selected));
      panels[index].hidden = !selected;
    }
  }

  for (const [index, button] of buttons.entries()) {
    button.addEventListener('click', () => activate(index));
    button.addEventListener('keydown', (event) => {
      const keys: Record<string, number> = {
        ArrowLeft: (index + buttons.length - 1) % buttons.length,
        ArrowRight: (index + 1) % buttons.length,
        Home: 0, End: buttons.length - 1,
      };
      const target = keys[event.key];
      if (typeof target !== 'number') return;
      event.preventDefault();
      activate(target);
      buttons[target].focus();
    });
  }
  tabs.prepend(list);
  tabs.classList.add('aw-tabs-ready');
  activate(0);
}

async function renderWidget(widget: HTMLElement, button: HTMLButtonElement) {
  const output = widget.querySelector<HTMLElement>('[data-aw-output]')!;
  const status = widget.querySelector<HTMLElement>('[data-aw-status]')!;
  const source = widget.querySelector('[data-aw-source] pre code')?.textContent?.trim() ?? '';
  if (widget.dataset.awState === 'loading' || widget.dataset.awState === 'ready') return;
  widget.dataset.awState = 'loading';
  widget.setAttribute('aria-busy', 'true');
  button.hidden = true;
  status.hidden = true;

  try {
    if (!source) throw new Error('没有可渲染的源码');
    if (widget.dataset.awRender === 'chart') {
      const config = chartConfig(source);
      const { default: Chart } = await loadChart();
      if (!widget.isConnected) return;
      const canvas = document.createElement('canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', widget.querySelector('figcaption')?.textContent || '图表');
      output.append(canvas);
      try {
        syncChartTheme(Chart);
        const chart = new Chart(canvas, {
          ...config,
          options: { ...config.options, animation: false, responsive: true },
        });
        charts.set(widget, chart);
        chartTheme ??= new MutationObserver(() => {
          syncChartTheme(Chart);
          for (const rendered of charts.values()) rendered.update('none');
        });
        chartTheme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
      } catch (error) {
        // Chart.js may register the canvas before validating scales and datasets.
        Chart.getChart(canvas)?.destroy();
        throw error;
      }
    } else {
      // Only engrave the score. The full entry also bundles audio, MIDI and editing.
      const { default: renderAbc } = await loadScore();
      if (!widget.isConnected) return;
      const scores = renderAbc(output, source, {
        responsive: 'resize',
        staffwidth: Math.max(230, Math.min(720, output.clientWidth - 30)),
      });
      if (!scores.some((score) => score.lines.length) || !output.querySelector('svg'))
        throw new Error('乐谱中没有可显示的音符');
    }
    widget.dataset.awState = 'ready';
  } catch (error) {
    if (!widget.isConnected) return;
    console.debug('Article widget rendering failed', error);
    output.replaceChildren();
    status.textContent = error instanceof TypeError
      ? '组件加载失败，请在网络恢复后重试。仍无法显示时可查看源码。'
      : '暂时无法显示，请检查源码。';
    widget.dataset.awState = 'error';
    status.hidden = false;
    button.hidden = false;
  } finally {
    widget.removeAttribute('aria-busy');
  }
}

// Upgrade the native title only where the browser can keep the explanation
// outside clipped cards and close it on Escape or a tap elsewhere.
function initBubble(trigger: HTMLElement) {
  if (!trigger.title || !('showPopover' in HTMLElement.prototype)) return;
  const tip = document.createElement('span');
  tip.id = 'article-bubble-' + ++widgetId;
  tip.className = 'aw-explanation';
  tip.popover = 'auto';
  tip.setAttribute('role', 'tooltip');
  tip.textContent = trigger.title;
  trigger.after(tip);
  trigger.removeAttribute('title');
  trigger.setAttribute('aria-describedby', tip.id);

  let origin = 0;
  function show() {
    if (tip.matches(':popover-open') || !trigger.isConnected) return;
    tip.showPopover();
    const rect = trigger.getBoundingClientRect();
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    const x = rect.left + (rect.width - width) / 2;
    const y = rect.top > height + 16 ? rect.top - height - 8 : rect.bottom + 8;
    tip.style.left = Math.max(12, Math.min(innerWidth - width - 12, x)) + 'px';
    tip.style.top = Math.max(8, Math.min(innerHeight - height - 8, y)) + 'px';
    // Do not leave a floating explanation behind as the reader scrolls away.
    origin = window.scrollY;
    window.addEventListener('scroll', onScroll);
    window.addEventListener('resize', hide, { once: true });
  }
  function onScroll() {
    // Focusing a trigger can queue a scroll event before the popover opens.
    if (window.scrollY !== origin) hide();
  }
  function hide() {
    if (tip.matches(':popover-open')) tip.hidePopover();
  }
  tip.addEventListener('beforetoggle', (event) => {
    if (event.newState !== 'closed') return;
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', hide);
  });
  trigger.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') show(); });
  trigger.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') hide(); });
  trigger.addEventListener('focus', () => { if (trigger.matches(':focus-visible')) show(); });
  trigger.addEventListener('blur', hide);
  trigger.addEventListener('click', show);
}

// Start the existing reveal once the sentence is visible, including after a
// reader opens a fold or switches tabs. With scripts disabled text stays visible.
let reveals: IntersectionObserver | undefined;
function initTypeit(sentence: HTMLElement) {
  if (!('IntersectionObserver' in window)) return;
  reveals ??= new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveals?.unobserve(entry.target);
      entry.target.classList.add('aw-typing');
    }
  });
  sentence.style.setProperty('--aw-steps', String(Math.max(1, [...(sentence.textContent || '').trim()].length)));
  reveals.observe(sentence);
}

// One observer per document, including nested tabs, folds and unlocked articles.
// Avoid loading either renderer for a reader who stays above the diagrams.
let upcoming: IntersectionObserver | undefined;
function watchWidget(widget: HTMLElement, run: HTMLButtonElement) {
  run.addEventListener('click', () => void renderWidget(widget, run));
  if (!('IntersectionObserver' in window)) return void renderWidget(widget, run);
  widget.dataset.awState = 'waiting';
  upcoming ??= new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting || !entry.target.isConnected) continue;
      observer.unobserve(entry.target);
      const figure = entry.target as HTMLElement;
      void renderWidget(figure, figure.querySelector<HTMLButtonElement>(':scope > [data-aw-run]')!);
    }
  }, { rootMargin: '240px 0px' });
  upcoming.observe(widget);
}

export function initArticleWidgets(scope: ParentNode) {
  scope.querySelectorAll<HTMLElement>('[data-aw-tabs], [data-aw-render]:not([data-aw-render="mermaid"]), .aw-audio, .aw-bubble, .aw-typeit').forEach((widget) => {
    if (initialized.has(widget)) return;
    initialized.add(widget);
    if (widget.matches('.aw-audio')) return initInlineAudio(widget);
    if (widget.matches('.aw-bubble')) return initBubble(widget);
    if (widget.matches('.aw-typeit')) return initTypeit(widget);
    if (widget.hasAttribute('data-aw-tabs')) return initTabs(widget);
    const run = widget.querySelector<HTMLButtonElement>(':scope > [data-aw-run]');
    if (run) watchWidget(widget, run);
  });
}

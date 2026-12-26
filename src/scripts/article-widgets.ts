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

const loadMermaid = renderer(() => import('./mermaid'), () => import('./mermaid?retry'));
const loadChart = renderer(() => import('chart.js/auto'), () => import('chart.js/auto?retry'));
const loadScore = renderer(
  () => import('abcjs/src/api/abc_tunebook_svg.js'),
  () => import('abcjs/src/api/abc_tunebook_svg.js?retry'),
);

let widgetId = 0;
const initialized = new WeakSet<Element>();
const charts = new Map<HTMLElement, () => void>();

document.addEventListener('astro:after-swap', () => {
  for (const [widget, dispose] of charts) {
    if (widget.isConnected) continue;
    dispose();
    charts.delete(widget);
  }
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
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  status.hidden = true;

  try {
    if (!source) throw new Error('没有可渲染的源码');
    if (widget.dataset.awRender === 'mermaid') {
      const { default: mermaid } = await loadMermaid();
      if (!widget.isConnected) return;
      const { svg } = await mermaid.render(`article-diagram-${++widgetId}`, source);
      if (!widget.isConnected) return;
      output.innerHTML = svg;
    } else if (widget.dataset.awRender === 'chart') {
      const config = chartConfig(source);
      const { default: Chart } = await loadChart();
      if (!widget.isConnected) return;
      const canvas = document.createElement('canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', widget.querySelector('figcaption')?.textContent || '图表');
      output.append(canvas);
      try {
        const chart = new Chart(canvas, {
          ...config,
          options: { ...config.options, animation: false, responsive: true },
        });
        charts.set(widget, () => chart.destroy());
      } catch (error) {
        // Chart.js may register the canvas before validating scales and datasets.
        Chart.getChart(canvas)?.destroy();
        throw error;
      }
    } else {
      // Only engrave the score. The full entry also bundles audio, MIDI and editing.
      const { default: renderAbc } = await loadScore();
      if (!widget.isConnected) return;
      const scores = renderAbc(output, source, { responsive: 'resize' });
      if (!scores.some((score) => score.lines.length) || !output.querySelector('svg'))
        throw new Error('乐谱中没有可显示的音符');
    }
    button.hidden = true;
  } catch (error) {
    if (!widget.isConnected) return;
    console.debug('Article widget rendering failed', error);
    output.replaceChildren();
    status.textContent = error instanceof TypeError
      ? '组件加载失败，请在网络恢复后重试。仍无法显示时可查看源码。'
      : '暂时无法显示，请检查源码。';
    status.hidden = false;
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}

function loadEmbed(widget: HTMLElement, button: HTMLButtonElement) {
  const frame = document.createElement('iframe');
  frame.src = widget.dataset.awEmbed!;
  frame.title = widget.querySelector('figcaption')?.textContent || '视频';
  frame.allow = 'fullscreen; picture-in-picture; encrypted-media';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  button.before(frame);
  button.hidden = true;
}

export function initArticleWidgets(scope: ParentNode) {
  scope.querySelectorAll<HTMLElement>('[data-aw-tabs], [data-aw-render], [data-aw-embed]').forEach((widget) => {
    if (initialized.has(widget)) return;
    initialized.add(widget);
    if (widget.hasAttribute('data-aw-tabs')) initTabs(widget);
    const run = widget.querySelector<HTMLButtonElement>(':scope > [data-aw-run]');
    if (run) {
      run.hidden = false;
      run.addEventListener('click', () => void renderWidget(widget, run));
    }
    const play = widget.querySelector<HTMLButtonElement>(':scope > [data-aw-play]');
    if (play) {
      play.hidden = false;
      play.addEventListener('click', () => loadEmbed(widget, play), { once: true });
    }
  });
}

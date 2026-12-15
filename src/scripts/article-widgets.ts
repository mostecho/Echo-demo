import { chartConfig } from '../../scripts/remark-article-widgets.mjs';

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
      const { default: mermaid } = await import('mermaid');
      if (!widget.isConnected) return;
      mermaid.initialize({
        startOnLoad: false, securityLevel: 'strict', theme: 'neutral',
        secure: ['secure', 'securityLevel', 'startOnLoad', 'maxTextSize', 'suppressErrorRendering'],
        suppressErrorRendering: true,
      });
      const { svg } = await mermaid.render(`article-diagram-${++widgetId}`, source);
      if (!widget.isConnected) return;
      output.innerHTML = svg;
    } else if (widget.dataset.awRender === 'chart') {
      const config = chartConfig(source);
      const { default: Chart } = await import('chart.js/auto');
      if (!widget.isConnected) return;
      const canvas = document.createElement('canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', widget.querySelector('figcaption')?.textContent || '图表');
      output.append(canvas);
      const chart = new Chart(canvas, {
        ...config,
        options: { ...config.options, animation: false, responsive: true },
      });
      charts.set(widget, () => chart.destroy());
    } else {
      const { default: abcjs } = await import('abcjs');
      if (!widget.isConnected) return;
      const scores = abcjs.renderAbc(output, source, { responsive: 'resize' });
      if (!scores.some((score) => score.lines.length) || !output.querySelector('svg'))
        throw new Error('乐谱中没有可显示的音符');
    }
    button.hidden = true;
  } catch (error) {
    console.debug('Article widget rendering failed', error);
    output.replaceChildren();
    status.textContent = '加载失败。可查看源码或重试。';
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
  scope.querySelectorAll<HTMLElement>('[data-aw-tabs], [data-aw-render], [data-aw-embed], [data-aw-spoiler]').forEach((widget) => {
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
    if (widget.hasAttribute('data-aw-spoiler')) {
      const reveal = () => {
        widget.classList.add('aw-visible');
        widget.removeAttribute('aria-label');
        widget.removeAttribute('tabindex');
      };
      widget.addEventListener('click', reveal, { once: true });
      widget.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        reveal();
      });
    }
  });
}

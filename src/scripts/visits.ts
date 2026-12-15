type Metric = 'page_pv' | 'site_pv' | 'site_uv';

let previous: AbortController | undefined;
let requestId = 0;

export function initVisitMetrics(body: HTMLElement) {
  previous?.abort();
  const { visitEndpoint: configured, visitOrigin } = document.documentElement.dataset;
  const views = [...body.querySelectorAll<HTMLElement>('[data-visit-metric]')];
  if (!configured || visitOrigin !== location.origin || !views.length) return;

  let endpoint: URL;
  try {
    endpoint = new URL(configured, location.href);
    if (endpoint.protocol !== 'https:' && endpoint.origin !== location.origin) return;
  } catch {
    return;
  }

  const controller = new AbortController();
  previous = controller;
  let formatter: Intl.NumberFormat;
  try {
    formatter = new Intl.NumberFormat(document.documentElement.lang || 'zh-CN');
  } catch {
    formatter = new Intl.NumberFormat();
  }
  const callback = `blogVisitCount_${Date.now()}_${++requestId}`;
  const callbacks = window as unknown as Record<string, (data: Partial<Record<Metric, unknown>>) => void>;
  const script = document.createElement('script');
  const cleanup = () => {
    clearTimeout(timeout);
    script.remove();
    delete callbacks[callback];
  };
  const timeout = setTimeout(() => controller.abort(), 6000);
  controller.signal.addEventListener('abort', cleanup, { once: true });
  document.addEventListener('astro:before-swap', () => controller.abort(), { once: true, signal: controller.signal });
  callbacks[callback] = (data) => {
    if (body === document.body && !controller.signal.aborted) {
      for (const view of views) {
        const raw = data?.[view.dataset.visitMetric as Metric];
        const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw;
        if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) continue;
        const output = view.querySelector('[data-visit-value]');
        if (!output) continue;
        output.textContent = formatter.format(value);
        view.hidden = false;
      }
    }
    controller.abort();
  };
  endpoint.searchParams.set('jsonpCallback', callback);
  script.src = endpoint.href;
  script.async = true;
  script.referrerPolicy = 'no-referrer-when-downgrade';
  script.addEventListener('error', () => controller.abort(), { once: true });
  document.head.append(script);
}

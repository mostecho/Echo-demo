import { onPage } from '../lib/page';

onPage(() => {
  const about = document.querySelector<HTMLElement>('.about-page:not([data-ready])');
  if (!about) return;
  about.dataset.ready = '';
  for (const section of about.querySelectorAll<HTMLElement>('[data-showcase]')) {
    const tabs = [...section.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    const panels = section.querySelectorAll<HTMLElement>('[role="tabpanel"]');
    const select = (index: number) => {
      tabs.forEach((tab, i) => {
        tab.tabIndex = i === index ? 0 : -1;
        tab.setAttribute('aria-selected', String(i === index));
        panels[i].inert = i !== index;
        panels[i].setAttribute('aria-hidden', String(i !== index));
      });
    };
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(index));
      tab.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'mouse') select(index);
      });
      tab.addEventListener('keydown', (event) => {
        let next: number;
        switch (event.key) {
          case 'ArrowRight':
            next = (index + 1) % tabs.length;
            break;
          case 'ArrowLeft':
            next = (index + tabs.length - 1) % tabs.length;
            break;
          case 'Home':
            next = 0;
            break;
          case 'End':
            next = tabs.length - 1;
            break;
          default:
            return;
        }
        event.preventDefault();
        select(next);
        tabs[next].focus();
      });
    });
  }
  for (const image of about.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')) {
    if (image.complete && !image.naturalWidth) image.hidden = true;
    image.addEventListener(
      'error',
      () => {
        image.hidden = true;
      },
      { once: true },
    );
  }
});

/** Run on initial load and after Astro swaps; callers guard by DOM element identity. */
export function onPage(init: () => void) {
  document.addEventListener('astro:page-load', init);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
}

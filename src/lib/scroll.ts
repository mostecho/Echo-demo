let count = 0;
let overflow = '';

/** Each overlay owns its lock; releasing one cannot unlock another. */
export function acquireScrollLock() {
  const root = document.documentElement;
  const lenis = window.__lenis;
  if (count++ === 0) {
    overflow = root.style.overflow;
    if (lenis) lenis.stop();
    else root.style.overflow = 'hidden';
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--count !== 0) return;
    root.style.overflow = overflow;
    window.__lenis?.start();
  };
}

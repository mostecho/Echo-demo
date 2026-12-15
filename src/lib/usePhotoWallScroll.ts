import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { reduced } from './motion';

const runway = (height: number) => height * 24;

/** Map a bounded document scroll range onto a continuous, forward photo stream. */
export function usePhotoWallScroll(enabled: boolean) {
  const wall = useRef<HTMLDivElement>(null);
  const origin = useRef(0);
  const gridTop = useRef(0);
  const [width, setWidth] = useState(innerWidth);
  const [view, setView] = useState(() => ({ origin: 0, top: 0, height: innerHeight }));
  const current = useRef(view);

  const jump = useCallback((top: number) => {
    window.scrollTo({ top, behavior: 'instant' });
    window.__lenis?.reset();
  }, []);

  useLayoutEffect(() => {
    const element = wall.current;
    if (!element || !enabled) return;
    let frame = 0;
    let navigationPending = false;
    function update(measure = false) {
      if (!element?.isConnected || navigationPending) return;
      const height = innerHeight;
      if (measure) {
        gridTop.current = scrollY + element.getBoundingClientRect().top;
        setWidth(element.clientWidth);
      }
      let local = scrollY - gridTop.current;
      const jumpForward = local >= runway(height) - 3 * height;
      const shift = jumpForward
        ? 16 * height
        : (local < 2 * height ? -Math.min(origin.current, 12 * height) : 0);
      if (shift !== 0) {
        origin.current += shift;
        local -= shift;
        const next = { origin: origin.current, top: Math.max(0, origin.current + local), height };
        // Position the same visible cards before shifting the native scroll offset.
        current.current = next;
        flushSync(() => setView(next));
        jump(gridTop.current + local);
        return;
      }
      const top = Math.max(0, origin.current + local);
      if (measure || Math.abs(top - current.current.top) >= height / 2) {
        const next = { origin: origin.current, top, height };
        current.current = next;
        setView(next);
      }
    }
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => update());
    };
    const measure = () => update(true);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', measure);
    const pause = () => { navigationPending = true; };
    document.addEventListener('astro:before-swap', pause);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      removeEventListener('scroll', schedule);
      removeEventListener('resize', measure);
      document.removeEventListener('astro:before-swap', pause);
    };
  }, [enabled, jump]);

  const center = useCallback(() => origin.current + scrollY - gridTop.current + innerHeight / 2, []);
  const reset = useCallback(() => {
    origin.current = 0;
    current.current = { origin: 0, top: 0, height: innerHeight };
    setView(current.current);
    jump(0);
  }, [jump]);

  const scrollToPhoto = useCallback((target: number) => {
    const height = innerHeight;
    let local = target - origin.current - height / 2;
    if ((local < 0 && origin.current > 0) || local > runway(height) - 2 * height) {
      origin.current = Math.max(0, target - 6 * height);
      local = target - origin.current - height / 2;
    }
    const top = Math.max(0, gridTop.current + local);
    const instant = reduced()
      || origin.current !== current.current.origin
      || Math.abs(scrollY - top) > 2 * height;
    if (instant) {
      current.current = { origin: origin.current, top: Math.max(0, origin.current + top - gridTop.current), height };
      setView(current.current);
      jump(top);
    } else if (window.__lenis) {
      window.__lenis.scrollTo(top, { duration: 0.85 });
    } else {
      window.scrollTo({ top, behavior: 'smooth' });
    }
  }, [jump]);

  return { wall, width, view, height: enabled ? runway(view.height) : undefined, center, reset, scrollToPhoto };
}

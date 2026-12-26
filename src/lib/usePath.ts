import { linkPath } from './link-visibility';
import { logicalPath } from './paths';
import { useEffect, useState } from 'react';

/** 在 View Transitions 的页面切换中，岛被持久化而不会重新渲染，所以要自己监听路径变化 */
export function usePath(initial: string) {
  const [path, setPath] = useState(initial);
  useEffect(() => {
    const sync = () => setPath(logicalPath(location.pathname));
    sync();
    document.addEventListener('astro:after-swap', sync);
    document.addEventListener('astro:page-load', sync);
    return () => {
      document.removeEventListener('astro:after-swap', sync);
      document.removeEventListener('astro:page-load', sync);
    };
  }, []);
  return path;
}

export const isActive = (path: string, href: string) => {
  const p = path.replace(/\/$/, '') || '/';
  href = linkPath(href);
  if (href === '/') return p === '/' || /^\/page\/\d+$/.test(p);
  return p === href || p.startsWith(href + '/');
};

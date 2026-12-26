import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sitePath } from '../../lib/paths';
import { isActive } from '../../lib/usePath';
import type { IconKey } from '../../config';
import type { NavNode } from '../../lib/nav';
import { useLanguage } from '../../lib/useLanguage';
import { Icon } from './Icon';

export const BUTTON_PRESS = 'motion-safe:transition-transform motion-safe:active:scale-90';
export const external = (href: string) => /^https?:/.test(href);
export const nodeHref = (n: NavNode) => n.href ?? n.children?.[0]?.href ?? '/';
export const nodeActive = (path: string, n: NavNode) => (n.href ? isActive(path, n.href) : !!n.children?.some((c) => isActive(path, c.href)));

/** 弹出层统一使用实色底：玻璃里面再套 backdrop-filter 不会生效 */
export const POP = 'bg-[var(--pop)] shadow-[inset_0_1px_0_var(--glass-hi),var(--shadow-lift)]';

export function RailIcon({
  label, icon, href, active, onClick, external: ext, onShow, expanded,
}: {
  label: string;
  icon: IconKey;
  href?: string;
  active?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  external?: boolean;
  onShow?: () => void;
  expanded?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const show = onShow ?? (() => setOpen(true));
  const cls = `relative grid size-10 place-items-center rounded-full transition-colors ${active ? 'text-accent' : 'text-fg-2 hover:text-fg'}`;
  const inner = (
    <span className="rail-icon relative">
      <Icon name={icon} size={20} strokeWidth={active ? 2.15 : 1.8} />
    </span>
  );
  return (
    <div
      className="relative"
      onMouseEnter={show}
      onMouseLeave={() => setOpen(false)}
      onFocus={show}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(false)}
    >
      <div className={BUTTON_PRESS}>
        {href ? (
          <a href={href} onClick={onClick} aria-label={label} className={cls}
            data-rail-link={onShow ? '' : undefined} aria-expanded={expanded}
            aria-controls={expanded ? 'rail-submenu' : undefined} aria-current={active ? 'page' : undefined}
            target={ext ? '_blank' : undefined} rel={ext ? 'noopener' : undefined}>
            {inner}
          </a>
        ) : (
          <button type="button" aria-label={label} onClick={onClick} className={cls}>
            {inner}
          </button>
        )}
      </div>
      {open && (
        <div className="rail-flyout absolute left-full top-1/2 z-10 origin-left -translate-y-1/2 pl-3">
          <span className={`grid h-8 place-items-center whitespace-nowrap rounded-full px-3.5 text-[0.8125rem] text-fg ${POP}`}>{label}</span>
        </div>
      )}
    </div>
  );
}

/** 导航栏顶部的头像 / Logo；没有图片时退回名字首字 */
function Flyout({ node, path }: { node: NavNode; path: string }) {
  const t = useLanguage();
  return (
    <div id="rail-submenu" className="rail-links w-max min-w-40 p-1.5">
      <p className="px-3 pb-1 pt-1.5 text-xs text-fg-3">{t(node.label)}</p>
      {node.children!.map((c) => {
        const on = isActive(path, c.href);
        return (
          <a
            key={c.href}
            href={sitePath(c.href)}
            className={`press flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-[0.8125rem] ${on ? 'bg-accent-soft text-accent' : 'text-fg-2 hover:bg-[rgb(var(--fg-rgb)/0.07)] hover:text-fg'}`}
          >
            {c.icon && <Icon name={c.icon} size={16} />}
            {t(c.label)}
          </a>
        );
      })}
    </div>
  );
}

/** 同一块面板跟随当前导航项，标题与子链接切换时只更新内容和尺寸。 */
export function RailMenu({ nav, path }: { nav: NavNode[]; path: string }) {
  const t = useLanguage();
  const activeIndex = nav.findIndex(node => nodeActive(path, node));
  const [open, setOpen] = useState<number | null>(null);
  const menu = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const current = open === null ? undefined : nav[open];
  const stopClose = useCallback(() => clearTimeout(timer.current), []);
  const close = useCallback(() => {
    stopClose();
    setOpen(null);
  }, [stopClose]);
  useEffect(() => {
    close();
    return stopClose;
  }, [path, close, stopClose]);

  useLayoutEffect(() => {
    const box = panel.current;
    const list = menu.current;
    const trigger = open === null ? null : list?.querySelectorAll<HTMLElement>('[data-rail-link]')[open];
    const content = box?.firstElementChild as HTMLElement | null;
    if (!box || !list || !trigger || !content) return;
    const align = () => {
      const rect = trigger.getBoundingClientRect();
      const fullHeight = content.offsetHeight;
      const height = Math.min(fullHeight, window.innerHeight - 24);
      const width = content.offsetWidth;
      const top = Math.max(12, Math.min(rect.top + (rect.height - height) / 2, window.innerHeight - height - 12));
      box.parentElement!.style.transform = `translateY(${top - list.getBoundingClientRect().top}px)`;
      box.style.height = `${height}px`;
      box.style.width = `${width}px`;
      box.style.overflowY = fullHeight > height ? 'auto' : 'hidden';
    };
    align();
    box.scrollTop = 0;
    const observer = new ResizeObserver(align);
    observer.observe(content);
    window.addEventListener('resize', align);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', align);
    };
  }, [open]);

  return (
    <nav ref={menu} className="relative flex flex-col gap-1"
      onMouseEnter={stopClose}
      onMouseLeave={() => {
        if (panel.current?.contains(document.activeElement)) return;
        stopClose();
        timer.current = window.setTimeout(close, 110);
      }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}
      onKeyDown={event => {
        if (open === null) return;
        const links = menu.current!.querySelectorAll<HTMLAnchorElement>('[data-rail-link]');
        const children = panel.current?.querySelectorAll('a');
        const target = event.target;
        if (event.key === 'Escape') {
          links[open].focus();
          close();
        } else if (children?.length && event.key === 'Tab') {
          let next: HTMLAnchorElement | undefined;
          if (!event.shiftKey && target === links[open]) next = children[0];
          if (event.shiftKey && target === children[0]) next = links[open];
          if (!event.shiftKey && target === children[children.length - 1]) next = links[open + 1];
          if (next) {
            event.preventDefault();
            next.focus();
          }
        }
      }}
    >
      <span aria-hidden="true" className="rail-selection absolute inset-x-0 top-0 h-10 rounded-2xl bg-accent-soft"
        style={{ opacity: activeIndex < 0 ? 0 : 1, transform: `translateY(calc(${Math.max(0, activeIndex)} * (100% + 0.25rem)))` }} />
      {nav.map((node, index) => {
        const show = () => {
          stopClose();
          setOpen(index);
        };
        return <RailIcon key={node.label} label={t(node.label)} icon={node.icon} href={sitePath(nodeHref(node))}
          active={index === activeIndex} external={external(nodeHref(node))} onShow={show}
          expanded={node.children ? open === index : undefined} />;
      })}
      {current && (
        <div className="rail-menu-position absolute left-full top-0 z-10 pl-3" onMouseEnter={stopClose}>
          <div className={`rail-panel w-max overflow-hidden rounded-[1.25rem] ${POP}`} ref={panel} data-lenis-prevent>
            {current.children ? <Flyout key={current.label} node={current} path={path} /> : (
              <span className="grid h-8 w-max place-items-center whitespace-nowrap px-3.5 text-[0.8125rem] text-fg">{t(current.label)}</span>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

import { logicalPath, postPath, sitePath } from '../../lib/paths';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { navigate } from 'astro:transitions/client';
import type { NavNode } from '../../lib/nav';
import { acquireScrollLock } from '../../lib/scroll';
import { useLanguage } from '../../lib/useLanguage';
import { isActive, usePath } from '../../lib/usePath';
import type { IconKey, SocialLink } from '../../config';
import { Icon } from './Icon';
import ThemeButton from './ThemeButton';
import type { DisplayOptions } from './DisplayPanel';

const SearchPanel = lazy(() => import('./SearchPanel'));
const DisplayPanel = lazy(() => import('./DisplayPanel'));
const BUTTON_PRESS = 'motion-safe:transition-transform motion-safe:active:scale-90';

interface Props {
  path: string;
  brand: { name: string; initial: string; image?: string };
  nav: NavNode[];
  social: SocialLink[];
  tools: { search: boolean; random: boolean; theme: boolean };
  randomSlugs: string[];
  search: { enable: boolean; hotkey: boolean; limit: number; provider: 'local' | 'pagefind' | 'algolia'; algolia?: { appId: string; searchKey: string; indexName: string } };
  /** 读者的外观设置面板；为 null 时不显示入口，也不加载面板 */
  display: DisplayOptions | null;
}

const external = (href: string) => /^https?:/.test(href);
const nodeHref = (n: NavNode) => n.href ?? n.children?.[0]?.href ?? '/';
const nodeActive = (path: string, n: NavNode) => (n.href ? isActive(path, n.href) : !!n.children?.some((c) => isActive(path, c.href)));

/** 弹出层统一使用实色底：玻璃里面再套 backdrop-filter 不会生效 */
const POP = 'bg-[var(--pop)] shadow-[inset_0_1px_0_var(--glass-hi),var(--shadow-lift)]';

function RailIcon({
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
function Brand({ brand, className }: { brand: Props['brand']; className: string }) {
  return (
    <a
      href={sitePath('/')}
      aria-label={brand.name}
      data-brand
      className={`${BUTTON_PRESS} grid place-items-center overflow-hidden rounded-full ${brand.image ? 'bg-[rgb(var(--fg-rgb)/0.1)] ring-1 ring-[rgb(var(--fg-rgb)/0.18)]' : 'bg-accent text-[0.95rem] font-semibold text-[var(--on-accent)]'} ${className}`}
    >
      {brand.image ? <img src={brand.image} alt="" width={40} height={40} className="size-full object-cover" draggable={false} /> : brand.initial}
    </a>
  );
}

function Sep() {
  return <span className="my-1.5 h-px w-5 bg-[rgb(var(--fg-rgb)/0.14)]" />;
}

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
function RailMenu({ nav, path }: { nav: NavNode[]; path: string }) {
  const t = useLanguage();
  const activeIndex = nav.findIndex(node => nodeActive(path, node));
  const [open, setOpen] = useState<number | null>(null);
  const menu = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const current = open === null ? undefined : nav[open];
  const stopClose = () => clearTimeout(timer.current);
  const close = () => {
    stopClose();
    setOpen(null);
  };
  useEffect(() => {
    close();
    return stopClose;
  }, [path]);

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

export default function Rail({ path: initial, brand, nav, social, tools, randomSlugs, search, display }: Props) {
  const t = useLanguage();
  const path = usePath(initial);
  const [searching, setSearching] = useState<boolean | null>(null);
  const [sheet, setSheet] = useState(false);
  const [settings, setSettings] = useState<boolean | null>(null);

  useEffect(() => setSheet(false), [path]);
  useEffect(() => {
    if (sheet) return acquireScrollLock();
  }, [sheet]);

  useEffect(() => {
    const open = () => { if (search.enable) setSearching(true); };
    const close = (state: boolean | null) => state === null ? null : false;
    const reset = () => { setSearching(close); setSheet(false); setSettings(close); };
    document.addEventListener('astro:before-swap', reset);
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      const typing = t?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
      const dialog = document.querySelector('dialog[open]');
      if (dialog && !dialog.contains(document.activeElement)) return;
      if (dialog && !dialog.hasAttribute('data-search-dialog')) return;
      if (search.enable && search.hotkey && !e.altKey && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearching((s) => !s);
      } else if (e.key === 'Escape') {
        reset();
      } else if (search.enable && search.hotkey && e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener('blog:search', open);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('astro:before-swap', reset);
      window.removeEventListener('blog:search', open);
      window.removeEventListener('keydown', key);
    };
  }, [search.enable, search.hotkey]);

  const random = (e?: React.MouseEvent) => {
    e?.preventDefault();
    const pool = randomSlugs.filter((s) => path.replace(/\/$/, '') !== logicalPath(postPath(s)).replace(/\/$/, ''));
    if (pool.length) navigate(postPath(pool[Math.floor(Math.random() * pool.length)]));
  };

  return (
    <>
      {/* 桌面端：左侧页面导航 */}
      <aside data-site-navigation aria-label={t('页面导航')} className="focus-dim fixed left-5 top-1/2 z-40 hidden -translate-y-1/2 lg:block">
        <div className="flex flex-col items-center gap-1">
          <Brand brand={brand} className="size-10 motion-safe:hover:scale-105" />
          <Sep />
          {search.enable && tools.search && <RailIcon label={t('搜索')} icon="search" onClick={() => setSearching(true)} />}
          {nav.length > 0 && <RailMenu nav={nav} path={path} />}
          {(tools.random || tools.theme || display) && <Sep />}
          {tools.random && randomSlugs.length > 0 && <RailIcon label={t('随机文章')} icon="shuffle" href={sitePath('/posts/')} onClick={random} />}
          {tools.theme && <ThemeButton />}
          {display && <RailIcon label={t('外观设置')} icon="sliders" onClick={() => setSettings((s) => !s)} />}
          {social.length > 0 && (
            <div className="flex flex-col items-center gap-1 [@media(max-height:800px)]:hidden">
              <Sep />
              {social.map((s) => (
                <RailIcon key={s.name} label={t(s.name)} icon={s.icon ?? 'link'} href={sitePath(s.href)} external={external(s.href)} />
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* 手机与平板：顶部浮动按钮 + 菜单面板 */}
      <div data-site-toolbar className="focus-dim fixed inset-x-0 top-0 z-50 flex items-center justify-between px-4 pt-3 lg:hidden">
        <Brand brand={brand} className="size-10 shadow-[var(--shadow)]" />
        <div className="glass flex items-center gap-0.5 p-1" style={{ borderRadius: 999 }}>
          {search.enable && tools.search && (
            <button type="button" aria-label={t('搜索')} onClick={() => setSearching(true)} className={`${BUTTON_PRESS} grid size-10 place-items-center rounded-full text-fg-2`}>
              <Icon name="search" size={19} />
            </button>
          )}
          <button type="button" aria-label={t('菜单')} aria-expanded={sheet} onClick={() => setSheet((s) => !s)} className={`${BUTTON_PRESS} grid size-10 place-items-center rounded-full text-fg-2`}>
            <Icon name={sheet ? 'close' : 'menu'} size={19} />
          </button>
        </div>
      </div>

      {sheet && (
        <>
          <div className="rail-shade fixed inset-0 z-[55] bg-[rgb(6_7_9/0.5)] backdrop-blur-md lg:hidden" onClick={() => setSheet(false)} />
          <div
            data-lenis-prevent
            className={`rail-sheet fixed inset-x-3 top-[4.25rem] z-[56] max-h-[calc(100dvh-5.5rem)] origin-top overflow-y-auto rounded-[1.75rem] p-4 lg:hidden ${POP}`}
          >
            <nav aria-label={t('页面导航')} className="space-y-4">
              {nav.map((n) =>
                n.children ? (
                  <div key={n.label}>
                    <p className="mb-2 px-1 text-xs text-fg-3">{t(n.label)}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {n.children.map((c) => (
                        <a key={c.href} href={sitePath(c.href)} className={`press flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-sm ${isActive(path, c.href) ? 'bg-accent-soft text-accent' : 'bg-[rgb(var(--fg-rgb)/0.05)] text-fg-2'}`}>
                          {c.icon && <Icon name={c.icon} size={17} />}
                          {t(c.label)}
                        </a>
                      ))}
                    </div>
                  </div>
                ) : (
                  <a key={n.label} href={sitePath(nodeHref(n))} className={`press flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-sm ${nodeActive(path, n) ? 'bg-accent-soft text-accent' : 'bg-[rgb(var(--fg-rgb)/0.05)] text-fg-2'}`}>
                    <Icon name={n.icon} size={17} />
                    {t(n.label)}
                  </a>
                ),
              )}
            </nav>
            <div className="mt-4 flex items-center justify-between border-t border-[rgb(var(--fg-rgb)/0.08)] pt-3">
              <div className="flex flex-wrap gap-1">
                {social.map((s) => (
                  <a key={s.name} href={sitePath(s.href)} aria-label={t(s.name)} data-icon={s.icon} className="profile-social press size-10">
                    <Icon name={s.icon ?? 'link'} size={20} />
                  </a>
                ))}
                {tools.random && randomSlugs.length > 0 && (
                  <button type="button" aria-label={t('随机文章')} onClick={random} className="grid size-10 place-items-center rounded-full text-fg-2">
                    <Icon name="shuffle" size={18} />
                  </button>
                )}
              </div>
              <div className="flex items-center">
                {display && (
                  <button type="button" aria-label={t('外观设置')} onClick={() => (setSheet(false), setSettings(true))} className="grid size-10 place-items-center rounded-full text-fg-3">
                    <Icon name="sliders" size={18} />
                  </button>
                )}
                {tools.theme && <ThemeButton />}
              </div>
            </div>
          </div>
        </>
      )}

      <Suspense fallback={null}>
        {search.enable && searching !== null && <SearchPanel open={searching} onClose={() => setSearching(false)} limit={search.limit} provider={search.provider} algolia={search.algolia} />}
        {display && settings !== null && <DisplayPanel open={settings} onClose={() => setSettings(false)} options={display} />}
      </Suspense>
    </>
  );
}

import { randomPost } from '../../lib/random-post';
import { postPath, sitePath } from '../../lib/paths';
import { lazy, Suspense, useEffect, useState } from 'react';
import { navigate } from 'astro:transitions/client';
import type { NavNode } from '../../lib/nav';
import { acquireScrollLock } from '../../lib/scroll';
import { useLanguage } from '../../lib/useLanguage';
import { isActive, usePath } from '../../lib/usePath';
import type { SocialLink } from '../../config';
import { Icon } from './Icon';
import ThemeButton from './ThemeButton';
import type { DisplayOptions } from './DisplayPanel';

const SearchPanel = lazy(() => import('./SearchPanel'));
const DisplayPanel = lazy(() => import('./DisplayPanel'));
import { BUTTON_PRESS, POP, external, nodeActive, nodeHref, RailIcon, RailMenu } from './RailMenu';

interface Props {
  path: string;
  brand: { name: string; initial: string; image?: string };
  nav: NavNode[];
  social: SocialLink[];
  tools: { search: boolean; random: boolean; theme: boolean };
  randomSlugs: string[];
  remoteRandom: boolean;
  postsEnabled: boolean;
  search: { enable: boolean; hotkey: boolean; limit: number; initialLimit: number; timeoutSeconds: number; provider: 'local' | 'pagefind' | 'algolia'; algolia?: { appId: string; searchKey: string; indexName: string } };
  /** 读者的外观设置面板；为 null 时不显示入口，也不加载面板 */
  display: DisplayOptions | null;
}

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

export default function Rail({ path: initial, brand, nav, social, tools, randomSlugs, remoteRandom, postsEnabled, search, display }: Props) {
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

  const random = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    const origin = location.href;
    const target = await randomPost(path, randomSlugs, remoteRandom);
    if (target && location.href === origin) navigate(target);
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
          {tools.random && randomSlugs.length > 0 && <RailIcon label={t('随机文章')} icon="shuffle" href={postsEnabled ? sitePath('/posts/') : postPath(randomSlugs[0])} onClick={random} />}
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
        {search.enable && searching !== null && <SearchPanel open={searching} onClose={() => setSearching(false)} limit={search.limit} initialLimit={search.initialLimit} timeoutSeconds={search.timeoutSeconds} provider={search.provider} algolia={search.algolia} />}
        {display && settings !== null && <DisplayPanel open={settings} onClose={() => setSettings(false)} options={display} />}
      </Suspense>
    </>
  );
}

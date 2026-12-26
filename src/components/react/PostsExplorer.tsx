import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fmtDate, fmtWords, postHref } from '../../lib/format';
import { flushSync } from 'react-dom';
import { LayoutGrid, List } from '../../lib/lucide.mjs';
import { reduced } from '../../lib/motion';
import { useLanguage } from '../../lib/useLanguage';
import { Cover } from './Cover';
import { Icon } from './Icon';
import { PostPoster, type PostCardData } from './PostPoster';
import Pagination from './Pagination';
import { CategoryFilter } from './CategoryFilter';

type View = 'grid' | 'list';
const pageSize = 24;

/** 「全部文章」页：海报墙 / 传统列表切换，按分类筛选 */
export default function PostsExplorer({ posts, categories, defaultView = 'grid' }: { posts: PostCardData[]; categories: { name: string; count: number }[]; defaultView?: View }) {
  const label = useLanguage();
  const [view, setView] = useState<View>(defaultView);
  const [cat, setCat] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const controls = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const userChange = useRef<'filter' | 'page' | null>(null);
  const pending = useRef<ViewTransition | null>(null);
  const cancelPaging = () => {
    pending.current?.skipTransition();
    pending.current = null;
    if (results.current) delete results.current.dataset.route;
  };

  useLayoutEffect(() => {
    const sync = () => {
      if (!results.current?.isConnected) return;
      cancelPaging();
      userChange.current = null;
      try {
        const saved = localStorage.getItem('posts-view');
        if (saved === 'list' || saved === 'grid') setView(saved);
      } catch {}
      const params = new URLSearchParams(location.search);
      const name = params.get('category');
      const requested = Number(params.get('page'));
      setCat(categories.some((category) => category.name === name) ? name : null);
      setPage(Number.isSafeInteger(requested) && requested > 0 ? requested : 1);
    };
    sync();
    addEventListener('popstate', sync);
    document.addEventListener('astro:page-load', sync);
    return () => {
      cancelPaging();
      removeEventListener('popstate', sync);
      document.removeEventListener('astro:page-load', sync);
    };
  }, [categories]);
  const pick = (v: View) => {
    if (v === view) return;
    cancelPaging();
    userChange.current = 'filter';
    setView(v);
    try { localStorage.setItem('posts-view', v); } catch {}
  };

  const filter = (category: string | null) => {
    if (category === cat && current === 1) return;
    cancelPaging();
    userChange.current = 'filter';
    const url = new URL(location.href);
    if (category === null) url.searchParams.delete('category');
    else url.searchParams.set('category', category);
    url.searchParams.delete('page');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    setCat(category);
    setPage(1);
  };
  const filtered = useMemo(() => cat === null ? posts : posts.filter((post) => post.category === cat), [posts, cat]);
  const last = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, last);
  const list = filtered.slice((current - 1) * pageSize, current * pageSize);
  useLayoutEffect(() => {
    if (!userChange.current) return;
    const paging = userChange.current === 'page';
    userChange.current = null;
    if (paging) {
      controls.current?.focus({ preventScroll: true });
      controls.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    if (reduced() || pending.current) return;
    const animation = results.current?.animate(
      [paging ? { opacity: 0, transform: 'translateX(7%)' } : { opacity: 0.54, transform: 'translateY(7px)' },
        { opacity: 1, transform: 'none' }],
      { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    return () => animation?.cancel();
  }, [cat, current, view]);
  const goToPage = (next: number) => {
    const target = results.current;
    if (next === current || !target) return;
    cancelPaging();
    const update = () => {
      userChange.current = 'page';
      const url = new URL(location.href);
      if (next === 1) url.searchParams.delete('page');
      else url.searchParams.set('page', String(next));
      history.replaceState(history.state, '', url);
      setPage(next);
    };
    if (reduced() || !document.startViewTransition) return update();
    target.dataset.route = 'out';
    const transition = document.startViewTransition(() => {
      if (pending.current !== transition || !target.isConnected) return;
      target.dataset.route = 'in';
      flushSync(update);
    });
    pending.current = transition;
    const clear = () => {
      if (pending.current !== transition) return;
      pending.current = null;
      delete target.dataset.route;
    };
    void transition.ready.catch(() => {});
    void transition.finished.then(clear, clear);
  };

  return (
    <>
      <div ref={controls} tabIndex={-1} className="mb-6 flex scroll-mt-24 items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <CategoryFilter categories={categories} total={posts.length} selected={cat} onSelect={filter} />
        </div>
        <div role="group" aria-label={label('视图')} className="glass flex gap-1 p-1" style={{ borderRadius: 999 }}>
          {(['grid', 'list'] as const).map((mode) => {
            const ViewIcon = mode === 'grid' ? LayoutGrid : List;
            const title = label(mode === 'grid' ? '海报墙' : '列表');
            return (
              <button key={mode} type="button" aria-pressed={view === mode} aria-label={title} title={title}
                onClick={() => pick(mode)}
                className="grid size-8 place-items-center rounded-full text-fg-2 transition-colors hover:text-fg aria-pressed:bg-accent-soft aria-pressed:text-accent">
                <ViewIcon size={18} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>

      <div ref={results} data-results-view={view}>
      {view === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <div key={p.slug} className="post-result-card glass glass-flat aspect-[4/5] overflow-hidden rounded-3xl sm:aspect-[3/4]">
              <PostPoster post={p} />
            </div>
          ))}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((p) => (
            <li
              key={p.slug}
              data-post-card
              className="post-result-card glass glass-flat group relative flex items-center gap-3 overflow-hidden rounded-3xl p-3 pr-4 sm:gap-5 sm:pr-6"
            >
              <div data-post-cover className="relative h-24 w-32 shrink-0 overflow-hidden rounded-2xl sm:h-28 sm:w-44">
                <Cover slug={p.slug} title={p.title} cover={p.cover} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="chip">{p.category}</span>
                  {p.pinned && <Icon name="pin" size={13} className="text-accent" />}
                </div>
                <h2 className="line-clamp-2 w-fit max-w-full text-lg font-semibold leading-snug tracking-tight group-hover:text-accent">
                  {p.title}
                </h2>
                <p className="mt-1 line-clamp-1 hidden text-sm text-fg-2 sm:block">{p.description}</p>
                <div className="mono mt-2 flex gap-3 text-[0.7rem] text-fg-3">
                  <span>{fmtDate(p.date)}</span>
                  <span>{p.minutes} min</span>
                  <span className="hidden sm:inline">{label('{count} 字', { count: fmtWords(p.words) })}</span>
                </div>
              </div>
              <a href={postHref(p.slug)} data-astro-prefetch="hover" aria-label={p.title} className="absolute inset-0 z-10" />
            </li>
          ))}
        </ul>
      )}
      </div>
      <Pagination page={current} last={last} onSelect={goToPage} />
    </>
  );
}

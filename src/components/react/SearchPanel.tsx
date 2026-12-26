import { sitePath } from '../../lib/paths';
import { LazyMotion, domAnimation, m as motion } from 'framer-motion';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { navigate } from 'astro:transitions/client';
import { acquireScrollLock } from '../../lib/scroll';
import { useLanguage } from '../../lib/useLanguage';
import { SPRING } from '../../lib/motion';
import { useMotionOff } from '../../lib/useMotion';
import { Icon } from './Icon';

interface SearchHit {
  id: string;
  type: 'post' | 'moment';
  title: string;
  url: string;
  description: string;
  category: string;
  text: string;
}
interface Doc extends SearchHit {
  tags: string[];
}
interface Indexed extends SearchHit {
  _t: string;
  _d: string;
  _c: string;
  _g: string;
  _x: string;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function score(d: Indexed, terms: string[]) {
  let total = 0;
  for (const t of terms) {
    let s = 0;
    if (d._t.includes(t)) s += 10 + (d._t.startsWith(t) ? 4 : 0);
    if (d._g.includes(t)) s += 6;
    if (d._c.includes(t)) s += 5;
    if (d._d.includes(t)) s += 4;
    if (d._x.includes(t)) s += 1;
    if (!s) return 0;
    total += s;
  }
  return total;
}

function snippet(d: SearchHit, terms: string[]) {
  const src = terms.some((term) => d.description.toLowerCase().includes(term)) ? d.description : d.text;
  const low = src.toLowerCase();
  const at = low.indexOf(terms[0] ?? '');
  if (at < 0) return d.description || src.slice(0, 90);
  const from = Math.max(0, at - 24);
  return (from > 0 ? '…' : '') + src.slice(from, from + 100);
}

function Mark({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>;
  const re = new RegExp(`(${terms.map(escapeRe).join('|')})`, 'gi');
  return (
    <>
      {text.split(re).map((part, i) =>
        i % 2 ? (
          <mark key={i} className="rounded bg-accent-soft px-0.5 text-accent">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

type SearchProvider = 'local' | 'pagefind' | 'algolia';
type AlgoliaConfig = { appId: string; searchKey: string; indexName: string };
type PagefindItem = { url: string; content: string; meta: Record<string, string> };
type PagefindResult = { results: { data: () => Promise<PagefindItem> }[] };
type Pagefind = {
  options: (options: { baseUrl: string }) => Promise<void>;
  search: (query: string) => Promise<PagefindResult | null>;
};
let pagefind: Promise<Pagefind> | undefined;

async function queryPagefind(query: string, limit: number): Promise<SearchHit[]> {
  const url = sitePath('/pagefind/pagefind.js');
  pagefind ??= (import(/* @vite-ignore */ url) as Promise<Pagefind>)
    .then(async (engine) => {
      // Custom record URLs already contain the Astro mount path.
      await engine.options({ baseUrl: '/' });
      return engine;
    })
    .catch((error) => {
      pagefind = undefined;
      throw error;
    });
  const response = await (await pagefind).search(query);
  const items = await Promise.all((response?.results ?? []).slice(0, limit).map((item) => item.data()));
  return items.map(({ url, meta, content }) => ({
    id: meta.id,
    type: meta.type as SearchHit['type'],
    title: meta.title,
    url,
    description: meta.description || '',
    category: meta.category || '',
    text: content.replaceAll('\u200b', ''),
  }));
}

async function queryAlgolia(query: string, limit: number, signal: AbortSignal, config?: Partial<AlgoliaConfig>) {
  if (!config?.appId || !config.searchKey || !config.indexName) throw new Error('Missing Algolia settings');
  const endpoint = `https://${encodeURIComponent(config.appId)}-dsn.algolia.net/1/indexes/${encodeURIComponent(config.indexName)}/query`;
  const response = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'X-Algolia-Application-Id': config.appId,
      'X-Algolia-API-Key': config.searchKey,
    },
    body: JSON.stringify({ query, hitsPerPage: limit, attributesToRetrieve: ['id', 'type', 'title', 'url', 'description', 'category', 'text'] }),
  });
  if (!response.ok) throw new Error('Algolia search unavailable');
  const { hits }: { hits: SearchHit[] } = await response.json();
  return hits.filter(({ url }) => typeof url === 'string' && /^\/(?!\/)/.test(url) && !url.includes('\\'));
}

export default function SearchPanel({ open, onClose, limit = 8, initialLimit, timeoutSeconds, provider, algolia }: {
  open: boolean; onClose: () => void; limit?: number; initialLimit: number; timeoutSeconds: number; provider: SearchProvider; algolia?: AlgoliaConfig;
}) {
  const timeoutMs = Number.isFinite(timeoutSeconds) ? Math.min(60, Math.max(1, timeoutSeconds)) * 1000 : 12000;
  const t = useLanguage();
  const disabled = useMotionOff();
  const [docs, setDocs] = useState<Indexed[] | null>(null);
  const [q, setQ] = useState('');
  const query = q.trim();
  const [remote, setRemote] = useState<{ query: string; hits: SearchHit[] | null } | null>(null);
  const appId = algolia?.appId;
  const searchKey = algolia?.searchKey;
  const indexName = algolia?.indexName;
  const effectiveProvider = import.meta.env.DEV && provider === 'pagefind' ? 'local' : provider;
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [localFailed, setLocalFailed] = useState(false);
  const list = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    if (!open || !dialog.current) return;
    const panel = dialog.current;
    const opener = document.activeElement;
    setQ('');
    setActive(0);
    panel.showModal();
    input.current?.focus();
    const release = acquireScrollLock();
    return () => {
      panel.close();
      release();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open || docs || effectiveProvider !== 'local') return;
    const request = new AbortController();
    setLocalFailed(false);
    const deadline = window.setTimeout(() => {
      request.abort();
      setLocalFailed(true);
    }, timeoutMs);
    fetch(sitePath('/search.json'), { signal: request.signal })
      .then((r) => { if (!r.ok) throw new Error('Search index unavailable'); return r.json(); })
      .then((all: Doc[]) => {
        if (request.signal.aborted) return;
        setDocs(all.map((d) => ({ ...d, _t: d.title.toLowerCase(), _d: d.description.toLowerCase(), _c: d.category.toLowerCase(), _g: d.tags.join(' ').toLowerCase(), _x: d.text.toLowerCase() })));
      })
      .catch(() => { if (!request.signal.aborted) setLocalFailed(true); })
      .finally(() => window.clearTimeout(deadline));
    return () => { window.clearTimeout(deadline); request.abort(); };
  }, [open, docs, effectiveProvider, timeoutMs]);

  useEffect(() => {
    setRemote(null);
    if (!open || effectiveProvider === 'local' || !query) return;
    const request = new AbortController();
    let deadline: number | undefined;
    const timer = window.setTimeout(async () => {
      deadline = window.setTimeout(() => {
        request.abort();
        setRemote({ query, hits: null });
      }, timeoutMs);
      try {
        const hits = effectiveProvider === 'pagefind'
          ? await queryPagefind(query, limit)
          : await queryAlgolia(query, limit, request.signal, { appId, searchKey, indexName });
        if (!request.signal.aborted) setRemote({ query, hits });
      } catch {
        if (!request.signal.aborted) setRemote({ query, hits: null });
      } finally {
        window.clearTimeout(deadline);
      }
    }, 180);
    return () => { window.clearTimeout(timer); window.clearTimeout(deadline); request.abort(); };
  }, [open, query, limit, effectiveProvider, appId, searchKey, indexName, timeoutMs]);

  const local = effectiveProvider === 'local';
  const remoteMatches = remote?.query === query ? remote : null;
  const failed = local ? localFailed : remoteMatches?.hits === null;
  const loading = !failed && (local ? !docs : Boolean(query && !remoteMatches));
  const terms = useMemo(() => q.toLowerCase().split(/\s+/).filter(Boolean), [q]);
  const results = useMemo(() => {
    if (!local) return remoteMatches?.hits ?? [];
    if (!docs) return [];
    if (!terms.length) return docs.slice(0, Math.max(0, Math.min(initialLimit, limit)));
    return docs
      .map((d) => ({ d, s: score(d, terms) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, limit)
      .map((x) => x.d);
  }, [docs, terms, limit, initialLimit, local, remoteMatches]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const go = (d?: SearchHit) => {
    if (!d) return;
    onClose();
    navigate(d.url);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown') (e.preventDefault(), setActive((a) => Math.min(a + 1, Math.max(0, results.length - 1))));
    else if (e.key === 'ArrowUp') (e.preventDefault(), setActive((a) => Math.max(a - 1, 0)));
    else if (e.key === 'Enter') (e.preventDefault(), go(results[active]));
  };

  return (
    <LazyMotion features={domAnimation}>
      <dialog
        ref={dialog}
        aria-label={t('搜索')}
        data-search-dialog
        onCancel={(event) => { event.preventDefault(); onClose(); }}
        onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
        className="fixed inset-x-0 top-[13vh] mx-auto w-[min(760px,calc(100%-2rem))] max-w-none overflow-visible bg-transparent p-0 text-fg backdrop:bg-black/50 backdrop:backdrop-blur-md"
      >
        {open && <motion.div
          className="glass w-full overflow-hidden"
          style={{ borderRadius: 32 }}
          initial={disabled ? false : { opacity: 0, scale: 0.94, y: -14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={disabled ? { duration: 0 } : SPRING}
        >
                <div className="flex items-center gap-3 px-6 py-5">
                  <Icon name="search" size={22} className="text-fg-3" />
                  <input
                    ref={input}
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    onKeyDown={onKey}
                    aria-label={t('搜索关键词')}
                    placeholder={t('搜索文章、标签、说说')}
                    className="min-w-0 flex-1 bg-transparent text-xl text-fg outline-none placeholder:text-fg-3"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button type="button" aria-label={t('关闭搜索')} onClick={onClose}><kbd>esc</kbd></button>
                </div>
                <div className="h-px bg-[rgb(var(--fg-rgb)/0.08)]" />
                <ul ref={list} data-lenis-prevent className="max-h-[50vh] overflow-y-auto p-2">
                  {(failed || loading) && <li role="status" className="px-4 py-8 text-center text-sm text-fg-3">{t(failed ? '搜索索引加载失败，关闭后可重试。' : '加载索引中…')}</li>}
                  {!failed && !loading && !query && (!local || initialLimit <= 0) && <li className="px-4 py-8 text-center text-sm text-fg-3">{t('输入关键词开始搜索')}</li>}
                  {!failed && !loading && (local ? !!docs && (initialLimit > 0 || Boolean(query)) : Boolean(query)) && results.length === 0 && <li className="px-4 py-10 text-center text-sm text-fg-3">{t('没有找到与「{query}」相关的内容', { query: q })}</li>}
                  {results.map((d, i) => (
                    <li key={d.id} onMouseMove={() => active !== i && setActive(i)}>
                      <a
                        href={d.url}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                          e.preventDefault();
                          go(d);
                        }}
                        className="relative block rounded-2xl px-4 py-3"
                      >
                        {active === i && <span className="absolute inset-0 rounded-2xl bg-[rgb(var(--fg-rgb)/0.07)]" />}
                        <span className="relative flex items-center justify-between gap-3">
                          <span className="truncate text-[0.95rem] font-medium text-fg">
                            <Mark text={d.title} terms={terms} />
                          </span>
                          <span className="chip shrink-0">{d.type === 'moment' ? t('说说') : d.category}</span>
                        </span>
                        <span className="relative mt-1 line-clamp-1 block text-[0.8125rem] text-fg-3">
                          <Mark text={terms.length ? snippet(d, terms) : d.description || d.text.slice(0, 90)} terms={terms} />
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
        </motion.div>}
      </dialog>
    </LazyMotion>
  );
}

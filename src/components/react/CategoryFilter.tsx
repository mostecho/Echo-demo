import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ListFilter } from '../../lib/lucide.mjs';
import { reduced } from '../../lib/motion';
import { postsPath } from '../../lib/paths';
import { useLanguage } from '../../lib/useLanguage';
import { Icon } from './Icon';
import '../../styles/category-filter.css';

interface Props {
  categories: { name: string; count: number }[];
  total: number;
  limit?: number;
  selected?: string | null;
  onSelect?: (category: string | null) => void;
  label?: string;
}

/** 常用分类占一行，完整分类可搜索。首页使用链接，文章页原位筛选。 */
export function CategoryFilter({ categories, total, limit = 5, selected = null, onSelect, label = '按分类筛选' }: Props) {
  const t = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const panelId = useId();
  const previous = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const nav = root.current?.querySelector<HTMLElement>('.category-nav');
    const selectedButton = nav?.querySelector<HTMLElement>('[data-selected]');
    if (!nav || !selectedButton) return;
    const last = previous.current;
    previous.current = selectedButton;
    const strip = selectedButton.closest<HTMLElement>('.category-strip');
    if (strip) {
      const item = selectedButton.getBoundingClientRect();
      const bounds = strip.getBoundingClientRect();
      strip.scrollLeft += Math.min(0, item.left - bounds.left) + Math.max(0, item.right - bounds.right);
    }
    if (!last?.isConnected || last === selectedButton || reduced()) return;
    const from = last.getBoundingClientRect();
    const to = selectedButton.getBoundingClientRect();
    if (!to.width || Math.abs(from.left - to.left) > nav.clientWidth) return;
    const offset = from.left - to.left + (from.width - to.width) / 2;
    const animation = selectedButton.querySelector('.category-pill')?.animate([
      { transform: `translateX(${offset}px) scaleX(${from.width / to.width})` },
      { transform: 'none' },
    ], { duration: 230, easing: 'cubic-bezier(.22,1,.36,1)' });
    return () => animation?.cancel();
  }, [selected]);
  const top = categories.slice(0, Math.max(0, limit));
  const selectedCategory = categories.find(({ name }) => name === selected);
  if (selectedCategory && !top.some(({ name }) => name === selected)) top.push(selectedCategory);
  const term = query.trim().toLocaleLowerCase();
  const matches = open && term ? categories.filter(({ name }) => name.toLocaleLowerCase().includes(term)) : categories;

  useEffect(() => {
    if (!open) return;
    input.current?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', outside);
    root.current?.addEventListener('keydown', escape);
    const currentRoot = root.current;
    return () => {
      document.removeEventListener('pointerdown', outside);
      currentRoot?.removeEventListener('keydown', escape);
    };
  }, [open]);

  const choice = (name: string | null, count: number, panel = false) => {
    const active = name === selected;
    const text = name ?? t('全部');
    const props = {
      className: panel ? 'category-result' : 'category-choice',
      title: text,
      'data-selected': active || undefined,
      children: <>{active && !panel && <span aria-hidden="true" className="category-pill" />}<span className="category-name">{text}</span><span className="category-count">{count}</span></>,
    };
    return onSelect ? (
      <button {...props} type="button" aria-pressed={active} onClick={() => {
        onSelect(name);
        setOpen(false);
        if (panel) trigger.current?.focus({ preventScroll: true });
      }} />
    ) : (
      <a {...props} href={postsPath(name)} />
    );
  };

  return (
    <div ref={root} className="category-filter" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <nav className="category-nav" aria-label={t(label)}>
        {choice(null, total)}
        <div className="category-strip">
          {top.map(({ name, count }) => <span key={name}>{choice(name, count)}</span>)}
        </div>
        {categories.length > 0 && (
          <button ref={trigger} type="button" className="category-more" aria-label={`${t('全部分类')} ${categories.length}`} aria-expanded={open} aria-controls={panelId} onClick={() => {
            if (!open) setQuery('');
            setOpen(!open);
          }}>
            {open ? <Icon name="close" size={18} /> : <ListFilter size={18} aria-hidden="true" />}
            <span className="hidden sm:inline">{t('全部分类')}</span>
            <span className="category-count">{categories.length}</span>
          </button>
        )}
      </nav>
      {open && (
        <section id={panelId} className="category-panel" aria-label={t('全部分类')}>
          <div className="category-search">
            <Icon name="search" size={17} />
            <input ref={input} type="search" aria-label={t('搜索分类')} placeholder={t('搜索分类')} value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <ul className="category-results" data-lenis-prevent>
            {!term && <li>{choice(null, total, true)}</li>}
            {matches.map(({ name, count }) => <li key={name}>{choice(name, count, true)}</li>)}
          </ul>
          {matches.length === 0 && <p role="status" className="px-4 py-6 text-center text-sm text-fg-2">{t('没有找到分类')}</p>}
        </section>
      )}
    </div>
  );
}

import { Fragment } from 'react';
import { homePagePath } from '../../lib/paths';
import { useLanguage } from '../../lib/useLanguage';
import { Icon } from './Icon';
import '../../styles/pagination.css';

interface Props {
  page: number;
  last: number;
  onSelect?: (page: number) => void;
}

/** 首页生成静态链接，文章筛选页在当前结果集内翻页。 */
export default function Pagination({ page, last, onSelect }: Props) {
  const t = useLanguage();
  if (last < 2) return null;
  const title = onSelect ? '文章分页' : '首页文章分页';
  const numbers = last <= 7
    ? Array.from({ length: last }, (_, i) => i + 1)
    : [...new Set([1, page - 1, page, page + 1, last])].filter(n => n >= 1 && n <= last);

  function control(number: number, rel?: 'prev' | 'next') {
    const label = rel === 'prev' ? '上一页' : rel === 'next' ? '下一页' : '第 {page} 页';
    const args = rel ? undefined : { page: number };
    const props = {
      className: 'page-number press',
      'aria-label': t(label, args),
      'aria-current': !rel && number === page ? 'page' as const : undefined,
      children: rel ? <Icon name={rel === 'prev' ? 'chevronsLeft' : 'chevronsRight'} size={22} /> : number,
    };
    if (onSelect) return <button {...props} type="button" onClick={() => onSelect(number)} />;
    return <a {...props} href={homePagePath(number)} rel={rel} data-astro-prefetch="hover"
      data-i18n-label={label} data-i18n-args={JSON.stringify(args)} />;
  }

  return (
    <nav className="post-pagination" aria-label={t(title)} data-i18n-label={onSelect ? undefined : title}>
      {page > 1 && control(page - 1, 'prev')}
      {numbers.map((number, i) => (
        <Fragment key={number}>
          {number - numbers[i - 1] > 1 && <span aria-hidden="true">…</span>}
          {control(number)}
        </Fragment>
      ))}
      {page < last && control(page + 1, 'next')}
      {onSelect && <span className="sr-only" aria-live="polite">{t('第 {page} / {last} 页', { page, last })}</span>}
    </nav>
  );
}

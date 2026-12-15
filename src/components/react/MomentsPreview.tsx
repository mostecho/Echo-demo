import { useEffect, useState } from 'react';
import { AnimatePresence, m as motion } from 'framer-motion';
import { useMotionOff } from '../../lib/useMotion';
import { momentHref } from '../../lib/paths';
import type { MomentLite } from '../../lib/posts';
import { useLanguage } from '../../lib/useLanguage';
import { Icon } from './Icon';

export interface MomentsPreviewConfig {
  interval: number;
  items: MomentLite[];
}

export function MomentsPreview({ interval, items }: MomentsPreviewConfig) {
  const t = useLanguage();
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reduceMotion = useMotionOff();
  const multiple = items.length > 1;
  const auto = multiple && interval > 0;
  const rotating = auto && !reduceMotion && !hovered && !focused;

  useEffect(() => {
    if (!rotating) return;
    const timer = setInterval(() => {
      if (!document.hidden) setIndex((n) => (n + 1) % items.length);
    }, interval * 1000);
    return () => clearInterval(timer);
  }, [rotating, interval, items.length]);

  const moment = items[index % items.length];
  if (!moment) return null;
  return (
    <div
      role="group"
      aria-label={t('说说轮播')}
      className="glass flex min-h-11 w-full min-w-0 items-center rounded-2xl px-1"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <a href={momentHref(moment.id)} className="group flex h-9 min-w-0 flex-1 items-center gap-2 rounded-xl px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        <Icon name="sparkles" size={15} className="shrink-0 text-accent" />
        <span className="shrink-0 font-medium text-fg">{t('说说')}</span>
        <span aria-hidden="true" className="h-3 w-px shrink-0 bg-[var(--color-line)]" />
        <span className="relative h-full min-w-0 flex-1 overflow-hidden">
          <AnimatePresence initial={false}>
            <motion.span
              key={moment.id}
              initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduceMotion ? 0 : -10 }}
              transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 flex min-w-0 items-center gap-3"
            >
              <span className="min-w-0 flex-1 truncate text-fg-2 transition-colors group-hover:text-fg group-focus-visible:text-fg">{moment.text || moment.mood || t('查看这条说说')}</span>
              <time dateTime={moment.date} className="hidden shrink-0 text-xs tabular-nums text-fg-3 sm:block">{moment.date}</time>
            </motion.span>
          </AnimatePresence>
        </span>
        <Icon name="arrowRight" size={15} className="shrink-0 text-fg-3 transition-colors group-hover:text-accent group-focus-visible:text-accent" />
      </a>
    </div>
  );
}

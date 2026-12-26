import { m as motion } from 'framer-motion';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLanguage } from '../../lib/useLanguage';
import { useMotionOff } from '../../lib/useMotion';
import { SPRING } from '../../lib/motion';
import { Icon } from './Icon';
import { PostPoster, type PostCardData } from './PostPoster';

/**
 * 置顶文章：像相册一样的堆叠卡片。最前面一张完整展示，后面的在上沿露出一道边。
 * 可以左右拖动、按箭头切换，也会自动轮播（鼠标悬停时暂停）。
 */
export function PinnedStack({ posts, interval }: { posts: PostCardData[]; interval: number }) {
  const t = useLanguage();
  const n = posts.length;
  const [front, setFront] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [dragging, setDragging] = useState(false);
  const stack = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const animation = useRef<Animation | null>(null);
  const dragged = useRef(false);
  const reduce = useMotionOff();
  const automatic = mounted && n > 1 && interval > 0 && !reduce;
  const running = automatic && !hidden && !hovered && !keyboardFocused && !dragging;
  const go = useCallback((d: number) => setFront((v) => (v + d + n) % n), [n]);

  const initialPosts = useRef(posts);
  useLayoutEffect(() => {
    const remembered = history.state?.pinnedSlug;
    const index = initialPosts.current.findIndex(post => post.slug === remembered);
    if (index > 0) setFront(index);
  }, []);

  useEffect(() => {
    setMounted(true);
    const node = stack.current;
    setHovered(window.matchMedia('(any-hover: hover)').matches && !!node?.matches(':hover'));
    const visibility = () => setHidden(document.hidden);
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  useEffect(() => {
    if (!automatic || !progress.current) return;
    const timer = progress.current.animate(
      [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration: interval * 1000, fill: 'forwards', easing: 'linear' },
    );
    timer.pause();
    timer.onfinish = () => go(1);
    animation.current = timer;
    return () => {
      timer.onfinish = null;
      timer.cancel();
      animation.current = null;
    };
  }, [automatic, interval, front, go]);
  useEffect(() => {
    if (running) animation.current?.play();
    else animation.current?.pause();
  }, [running, front, interval, automatic]);

  return (
    <div
      ref={stack}
      className="@container/stack relative h-full pt-7"
      aria-roledescription={t('轮播图')}
      aria-label={t('置顶文章')}
      role="region"
      onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => setKeyboardFocused(event.target.matches(':focus-visible'))}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocused(false);
      }}
      onClickCapture={(e) => {
        // 拖动结束时浏览器仍会触发一次 click，拦掉它，免得误跳转
        if (dragged.current) {
          e.preventDefault();
          e.stopPropagation();
        } else if ((e.target as Element).closest('[data-post-card] a') && history.state) {
          history.replaceState({ ...history.state, pinnedSlug: posts[front].slug }, '');
        }
      }}
    >
      {posts.map((p, idx) => {
        const rel = (idx - front + n) % n;
        const depth = Math.min(rel, 3);
        const isFront = rel === 0;
        if (rel > 2 && rel !== n - 1) return null;
        return (
          <motion.div
            key={p.slug}
            className="absolute inset-x-0 bottom-0 top-7 overflow-hidden shadow-[var(--shadow)]"
            style={{ borderRadius: 24, transformOrigin: '50% 0%', zIndex: 4 - depth, touchAction: 'pan-y' }}
            initial={false}
            animate={{
              y: -depth * 11,
              scale: 1 - depth * 0.045,
              rotate: isFront ? 0 : (rel % 2 ? -1 : 1) * 1.1,
              opacity: rel < 3 ? 1 : 0,
              filter: `brightness(${1 - depth * 0.2})`,
            }}
            transition={!mounted || reduce ? { duration: 0 } : SPRING}
            drag={isFront && n > 1 ? 'x' : false}
            dragTransition={reduce ? { timeConstant: 1, bounceStiffness: 10000, bounceDamping: 200 } : undefined}
            dragSnapToOrigin
            dragElastic={0.6}
            onDragStart={() => {
              dragged.current = true;
              setDragging(true);
            }}
            onDragEnd={(_, info) => {
              setDragging(false);
              if (info.offset.x < -70 || info.velocity.x < -450) go(1);
              else if (info.offset.x > 70 || info.velocity.x > 450) go(-1);
              setTimeout(() => (dragged.current = false), 60);
            }}
            whileTap={isFront ? { cursor: 'grabbing' } : undefined}
            aria-hidden={!isFront}
            inert={!isFront}
          >
            <PostPoster post={p} variant="pinned" prefetch={isFront} priority={idx === 0 && isFront} />
          </motion.div>
        );
      })}

      {n > 1 && (
        <div className="pin-ctl absolute bottom-4 right-4 z-[40] flex items-center gap-1 rounded-full p-1 text-white">
          <button type="button" aria-label={t('上一张置顶')} onClick={() => go(-1)} className="press grid size-8 place-items-center rounded-full hover:bg-white/20">
            <Icon name="arrowLeft" size={15} />
          </button>
          <span className="pin-position" aria-label={t('置顶文章')}>
            <span className="mono text-[0.65rem] tabular-nums"><span data-pin-current>{front + 1}</span><span className="mx-1 opacity-50">/</span>{n}</span>
            <span className="pin-track relative block h-0.5 w-10 overflow-hidden rounded-full" aria-hidden="true">
              <span key={front} ref={progress} className="pin-fill absolute inset-0 rounded-full bg-white" style={{ transform: automatic ? 'scaleX(0)' : 'scaleX(1)' }} />
            </span>
          </span>
          <button type="button" aria-label={t('下一张置顶')} onClick={() => go(1)} className="press grid size-8 place-items-center rounded-full hover:bg-white/20">
            <Icon name="arrowRight" size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

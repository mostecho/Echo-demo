import { AnimatePresence, LazyMotion, domAnimation, m as motion } from 'framer-motion';
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMotionOff } from '../../lib/useMotion';
import { EASE_SPRING, reduced, SPRING } from '../../lib/motion';
import { acquireScrollLock } from '../../lib/scroll';
import { useLanguage } from '../../lib/useLanguage';
import { layoutPhotoWall, nearestPhotoTile, tilesInView, type WallTile } from '../../lib/photo-wall';
import { usePhotoWallScroll } from '../../lib/usePhotoWallScroll';
import { Icon } from './Icon';

export interface WallPhoto {
  id: string;
  sm: string;
  md: string;
  lg: string;
  w: number;
  h: number;
  color: string;
  title: string;
  artist: string;
  album: string;
  desc: string;
}
interface Props {
  photos: WallPhoto[];
  albums: { name: string; desc: string }[];
}
const pad = (n: number) => String(n).padStart(2, '0');

function thumbnailTransform(panel: HTMLDialogElement, tile: HTMLElement | null) {
  const source = tile?.getBoundingClientRect();
  if (!source || source.bottom <= 0 || source.top >= innerHeight) return 'scale(.96)';
  const box = panel.getBoundingClientRect();
  const x = source.left + source.width / 2 - box.left - box.width / 2;
  const y = source.top + source.height / 2 - box.top - box.height / 2;
  return `translate(${x}px, ${y}px) scale(${Math.min(source.width / box.width, source.height / box.height)})`;
}

function retryPhoto(image: HTMLImageElement, fallbacks: string[]) {
  // 浏览器会根据视口和像素密度选择首张图。只尝试尚未请求过的尺寸。
  const attempted = new Set((image.dataset.attempted ?? '').split(' '));
  attempted.add(image.currentSrc || image.src);
  const next = fallbacks.find(src => !attempted.has(new URL(src, document.baseURI).href));
  if (!next) {
    image.hidden = true;
    return;
  }
  image.dataset.attempted = [...attempted].join(' ').trim();
  image.src = next;
  image.removeAttribute('srcset');
}

const Card = memo(function Card({ item, photo: p, offset, active, sizes, onPick }: {
  item: WallTile; photo: WallPhoto; offset: number; active: boolean; sizes: string; onPick: (i: WallTile) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(item)}
      data-idx={item.idx}
      data-key={item.key}
      data-active={active || undefined}
      aria-label={`${p.title}，${p.artist}`}
      className="wall-card group absolute inset-x-0 block w-full cursor-pointer overflow-hidden text-left"
      style={{ top: item.top - offset, height: item.height, backgroundColor: p.color }}
    >
      <span className="wall-error"><Icon name="images" size={26} /></span>
      <img
        onError={e => retryPhoto(e.currentTarget, [p.sm, p.md])}
        className="wall-img absolute inset-0 h-full w-full object-cover"
        src={p.sm} srcSet={`${p.sm} 520w, ${p.md} 1280w`} sizes={sizes}
        alt="" loading="lazy" decoding="async" draggable={false}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-12">
        <p className="truncate text-[13px] font-semibold leading-tight tracking-tight text-white">{p.title}</p>
        <p className="mt-0.5 truncate text-[11px] text-white/65">{p.artist}</p>
      </div>
    </button>
  );
});

/** 沉浸式相册：虚拟化瀑布流与大图详情。 */
export default function PhotoWall({ photos, albums }: Props) {
  const [album, setAlbum] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const disabled = useMotionOff();
  const zoom = useRef<Animation | null>(null);
  const [direction, setDirection] = useState(1);
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const list = useMemo(() => (album === null ? photos : photos.filter((p) => p.album === album)), [album, photos]);
  const n = list.length;
  const { wall, width, view, height, center, reset, scrollToPhoto } = usePhotoWallScroll(n > 0);
  const cols = width >= 1440 ? 5 : width >= 920 ? 4 : width >= 620 ? 3 : 2;
  const columns = useMemo(() => layoutPhotoWall(list, cols, width), [list, cols, width]);
  const start = Math.max(view.origin, view.top - view.height);
  const end = view.top + 2.5 * view.height;
  const visible = useMemo(() => columns.map((column, col) => tilesInView(column, col, start, end)), [columns, start, end]);

  const goto = useCallback(
    (idx: number, scroll = true) => {
      const tile = nearestPhotoTile(columns, idx, center());
      setActive(idx);
      setActiveKey(tile?.key ?? null);
      if (scroll && tile) scrollToPhoto(tile.top + tile.height / 2);
    },
    [center, columns, scrollToPhoto],
  );
  const step = useCallback((d: number, scroll = true) => {
    setDirection(d);
    if (n) goto((((active ?? (d > 0 ? -1 : 0)) + d) % n + n) % n, scroll);
  }, [active, n, goto]);

  const pick = useCallback((it: WallTile) => {
    setActive(it.idx);
    setActiveKey(it.key);
    setOpen(true);
  }, []);

  const clear = () => {
    setOpen(false);
    setActive(null);
    setActiveKey(null);
  };

  const activeTile = useCallback(() => wall.current?.querySelector<HTMLElement>('[data-active]') ?? null, [wall]);
  const close = () => {
    const panel = dialog.current;
    const content = panel?.firstElementChild;
    if (!panel || !content || reduced()) return clear();
    const current = getComputedStyle(content);
    const from = { transform: current.transform, opacity: current.opacity };
    zoom.current?.cancel();
    zoom.current = content.animate([from, { transform: thumbnailTransform(panel, activeTile()), opacity: 0 }],
      { duration: 245, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    zoom.current.onfinish = clear;
  };

  const chooseAlbum = (name: string | null) => {
    if (name === album) return;
    clear();
    setAlbum(name);
    reset();
  };

  useLayoutEffect(() => {
    if (!open || !dialog.current) return;
    const panel = dialog.current;
    const opener = document.activeElement;
    panel.showModal();
    closeButton.current?.focus();
    const release = acquireScrollLock();
    if (!reduced() && panel.firstElementChild) {
      zoom.current = panel.firstElementChild.animate([
        { transform: thumbnailTransform(panel, activeTile()), opacity: 0.2 }, { transform: 'none', opacity: 1 },
      ], { duration: 400, easing: EASE_SPRING });
    }
    return () => {
      zoom.current?.cancel();
      zoom.current = null;
      panel.close();
      release();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open, activeTile]);

  const photo = active !== null ? list[active] : null;
  const sizes = `${Math.round(100 / cols)}vw`;
  const t = useLanguage();
  const tabs = [{ name: null, label: t('全部'), count: photos.length }, ...albums.map((a) => ({ name: a.name, label: a.name, count: photos.filter((p) => p.album === a.name).length }))];
  const body = typeof document !== 'undefined' ? document.body : null;

  return (
    <LazyMotion features={domAnimation}>
      <div className="wall" data-has-active={active !== null || undefined}>
        <h1 className="sr-only">{t('相册')}</h1>

        <div className="sticky top-16 z-30 mb-1.5 flex items-center justify-between gap-3 lg:top-2">
          <div role="group" aria-label={t('相册')} className="glass flex max-w-full gap-1 overflow-x-auto p-1" style={{ borderRadius: 999 }}>
            {tabs.map((t) => (
              <button key={JSON.stringify(t.name)} type="button" aria-pressed={album === t.name} onClick={() => chooseAlbum(t.name)} className={`relative h-8 shrink-0 rounded-full px-3.5 text-sm transition-colors ${album === t.name ? 'text-fg' : 'text-fg-3 hover:text-fg-2'}`}>
                {album === t.name && <span className="absolute inset-0 rounded-full bg-[rgb(var(--fg-rgb)/0.12)] shadow-[inset_0_1px_0_var(--glass-hi)]" />}
                <span className="relative flex items-center gap-1.5">
                  {t.label}
                  <span className="mono text-[0.68rem] opacity-60">{t.count}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div ref={wall} className="wall-stream relative flex items-stretch gap-1.5" style={{ height }}>
          {visible.map((column, i) => (
            <div key={i} className="relative min-w-0 flex-1">
              {column.map((it) => (
                <Card key={it.key} item={it} photo={list[it.idx]} offset={view.origin} active={activeKey === it.key} sizes={sizes} onPick={pick} />
              ))}
            </div>
          ))}
        </div>

        {body &&
          createPortal(
            <div data-theme="dark" className="contents">
              {/* 全局暗色遮罩：选中后更深，让被选中的那张更突出 */}
              <div aria-hidden className="pointer-events-none fixed inset-0 -z-[1] bg-[rgb(6_7_9)] transition-opacity duration-700" style={{ opacity: active !== null ? 0.8 : 0.5 }} />

              <dialog
                ref={dialog}
                aria-label={photo?.title ?? t('相片详情')}
                onCancel={(e) => { e.preventDefault(); close(); }}
                onClick={(e) => { if (e.target === e.currentTarget) close(); }}
                onKeyDown={(e) => {
                  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.nativeEvent.isComposing) return;
                  if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
                  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    e.preventDefault();
                    step(e.key === 'ArrowLeft' ? -1 : 1, false);
                  }
                }}
                className="fixed inset-0 m-auto w-[min(1440px,calc(100%-1.5rem))] max-w-none overflow-visible bg-transparent p-0 text-fg backdrop:bg-black/60 backdrop:backdrop-blur-xl"
              >
                {open && photo && (
                    <div
                      className="relative grid max-h-[86dvh] w-full overflow-hidden bg-[rgb(22_23_28/0.78)] text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.12),var(--shadow-lift)] backdrop-blur-3xl md:grid-cols-[minmax(0,1fr)_16rem]"
                      style={{ borderRadius: 28 }}
                    >
                      <div className="relative grid min-h-[40vh] place-items-center bg-black/30 p-2 md:min-h-[60vh]">
                        <span className="wall-error">{t('图片加载失败')}</span>
                        <AnimatePresence initial={false} custom={direction}>
                          <motion.img
                            key={photo.id}
                            onError={e => retryPhoto(e.currentTarget, [photo.md, photo.sm])}
                            src={photo.md}
                            srcSet={photo.md === photo.lg ? undefined : `${photo.md} 1280w, ${photo.lg} ${Math.min(photo.w, 2400)}w`}
                            sizes="(min-width: 768px) calc(100vw - 18rem), 94vw"
                            alt={photo.title}
                            width={photo.w} height={photo.h}
                            initial={disabled ? false : { opacity: 0, x: direction * 30 }}
                            animate={{ opacity: 1, x: 0 }}
                            variants={{ leave: (d: number) => ({ opacity: 0, x: -d * 30 }) }}
                            exit="leave"
                            transition={{ duration: disabled ? 0 : 0.23, ease: 'easeOut' }}
                            className="col-start-1 row-start-1 max-h-[56dvh] w-full rounded-2xl object-contain md:max-h-[78dvh]"
                            style={{ backgroundColor: photo.color }}
                          />
                        </AnimatePresence>
                        {([-1, 1] as const).map((d) => (
                          <motion.button
                            key={d}
                            type="button"
                            aria-label={t(d < 0 ? '上一张' : '下一张')}
                            onClick={() => step(d, false)}
                            whileHover={disabled ? undefined : { scale: 1.08 }}
                            whileTap={disabled ? undefined : { scale: 0.92 }}
                            transition={SPRING}
                            className={`absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white backdrop-blur-xl ${d < 0 ? 'left-3' : 'right-3'}`}
                          >
                            <Icon name={d < 0 ? 'arrowLeft' : 'arrowRight'} size={18} />
                          </motion.button>
                        ))}
                      </div>
                      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-5" data-lenis-prevent>
                        <div className="flex items-start justify-between gap-4">
                          <span className="mono text-xs text-fg-3">{pad((active ?? 0) + 1)} / {pad(n)}</span>
                          <button ref={closeButton} type="button" aria-label={t('关闭')} onClick={close} className="press grid size-8 shrink-0 place-items-center rounded-full bg-[rgb(var(--fg-rgb)/0.08)] text-fg-2 hover:text-fg">
                            <Icon name="close" size={16} />
                          </button>
                        </div>
                        <div>
                          <h2 className="text-xl font-semibold leading-tight tracking-tight">{photo.title}</h2>
                          <p className="mt-1.5 text-sm text-fg-2">{photo.artist}</p>
                        </div>
                        {photo.desc && <p className="text-sm leading-relaxed text-fg-2">{photo.desc}</p>}
                        <dl className="mono mt-auto grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-xs">
                          <dt className="text-fg-3">{t('相册')}</dt>
                          <dd>{photo.album}</dd>
                          <dt className="text-fg-3">{t('尺寸')}</dt>
                          <dd>{photo.w} × {photo.h}</dd>
                        </dl>
                      </div>
                    </div>
                )}
              </dialog>


            </div>,
            body,
          )}
      </div>
    </LazyMotion>
  );
}


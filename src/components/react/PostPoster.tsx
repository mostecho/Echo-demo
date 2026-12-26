import type { PostLite } from '../../lib/posts';
import { fmtDate, fmtWords, postHref } from '../../lib/format';
import { Cover } from './Cover';
import { useLanguage } from '../../lib/useLanguage';
import { Icon } from './Icon';

type Variant = 'pinned' | 'tall' | 'wide';
export type PostCardData = Pick<PostLite, 'slug' | 'title' | 'description' | 'date' | 'category' | 'tags' | 'cover' | 'pinned' | 'minutes' | 'words' | 'external'>;

/** 整面海报式文章卡。整块可点靠独立的覆盖链接，不依赖伪元素 */
export function PostPoster({ post, variant = 'tall', prefetch = true, priority }: { post: PostCardData; variant?: Variant; prefetch?: boolean; priority?: boolean }) {
  const t = useLanguage();
  const big = variant === 'pinned';
  const wide = variant === 'wide';
  const external = Boolean(post.external);
  const href = post.external ?? postHref(post.slug);
  return (
    <div data-post-card className="group relative h-full overflow-hidden rounded-[inherit] text-white">
      <div data-post-cover className="absolute inset-0 overflow-hidden rounded-[inherit]">
        <div className="absolute inset-0">
          <Cover slug={post.slug} title={post.title} cover={post.cover} priority={priority} />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[rgb(8_9_12/0.86)] via-[rgb(8_9_12/0.28)] to-transparent" />
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 p-4">
        <span className="mr-auto truncate rounded-full bg-black/40 px-3 text-xs leading-7 text-white/85 shadow-[inset_0_1px_0_rgb(255_255_255/0.14)]">
          {post.category}
        </span>
        {post.pinned && (
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-black/40 text-white/85">
            <Icon name="pin" size={14} />
          </span>
        )}
        <span className="post-arrow shrink-0"><Icon name="arrowUpRight" size={18} /></span>
      </div>

      <div className={`pointer-events-none absolute inset-x-0 bottom-0 flex flex-col ${big ? 'gap-3 p-6 sm:p-7 @max-md/stack:bottom-10' : 'gap-2 p-5'}`}>
        <h2
          className={
            big
              ? 'display-heading w-fit max-w-full text-[clamp(1.75rem,3vw,2.6rem)] font-semibold leading-[1.18] [text-wrap:balance]'
              : `display-heading w-fit max-w-full line-clamp-3 ${wide ? 'text-[clamp(1.25rem,2.15vw,1.7rem)]' : 'text-xl'} font-semibold leading-snug [text-wrap:balance]`
          }
        >
          {post.title}
        </h2>
        <div className={`flex flex-col ${big ? 'gap-3' : 'gap-2'}`}>
          {post.description && (
            <p className={`line-clamp-2 text-white/70 ${big ? 'max-w-[34rem] text-[0.95rem] leading-relaxed' : 'text-[0.8125rem] leading-relaxed'}`}>
              {post.description}
            </p>
          )}
          {external ? null : wide ? (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-white/75">
                <span className="inline-flex items-center gap-1"><Icon name="clock" size={12} />{t('{count} 分钟', { count: post.minutes })}</span>
                <span>{t('{count} 字', { count: fmtWords(post.words) })}</span>
              </div>
              <div className="flex min-w-0 items-baseline justify-between gap-3 text-xs text-white/80">
                <div className="flex min-w-0 items-baseline gap-2">
                  {post.tags.slice(0, 2).map((tag) => <span key={tag} className="min-w-0 truncate">#{tag}</span>)}
                </div>
                <time dateTime={post.date} className="ml-auto shrink-0 whitespace-nowrap tabular-nums">{fmtDate(post.date)}</time>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-white/75">
                <time dateTime={post.date}>{fmtDate(post.date)}</time>
                <span>{post.minutes} min</span>
                <span>{t('{count} 字', { count: fmtWords(post.words) })}</span>
              </div>
              {post.tags.length > 0 && (
                <div className="flex flex-wrap gap-x-2 text-xs text-white/70 @md/stack:pr-36">
                  {post.tags.slice(0, big ? 4 : 2).map((tag) => <span key={tag} className="min-w-0 truncate">#{tag}</span>)}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <a
        href={href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
        data-astro-prefetch={!external && prefetch ? (priority ? 'viewport' : 'hover') : undefined}
        aria-label={post.title}
        className="absolute inset-0 z-10 rounded-[inherit]"
      />
    </div>
  );
}

import { taxonomyPath, sitePath } from '../../lib/paths';
import { LazyMotion, domDrag } from 'framer-motion';
import type { ReactNode } from 'react';
import { PinnedStack } from './PinnedStack';
import { useLanguage } from '../../lib/useLanguage';
import { Icon, type IconName } from './Icon';
import { PostPoster, type PostCardData } from './PostPoster';
import { MomentsPreview, type MomentsPreviewConfig } from './MomentsPreview';
import { CategoryFilter } from './CategoryFilter';

export interface Profile {
  name: string;
  subtitle: string;
  bio: string;
  techStack: string[];
  avatar?: string;
  social: { name: string; href: string; icon?: IconName }[];
  posts: number;
  tagCount: number;
}

export interface HomeConfig {
  filterBar: boolean;
  filterMax: number;
  tiles: { profile: boolean; categories: boolean; tags: boolean };
  tagsLimit: number;
  pinnedInterval: number;
}

interface Props {
  home: HomeConfig;
  posts: PostCardData[];
  moments?: MomentsPreviewConfig;
  categories: { name: string; count: number }[];
  tags: { name: string; count: number }[];
  profile?: Profile;
  postsPage: boolean;
  categoriesPage: boolean;
  tagsPage: boolean;
}

type Tile = { key: string; span: string; node: ReactNode; bare?: boolean; flat?: boolean };

function Avatar({ profile, size = 80 }: { profile: Profile; size?: number }) {
  return profile.avatar ? (
    <img src={sitePath(profile.avatar)} alt={profile.name} width={size} height={size} className="home-avatar shrink-0 rounded-[26%] object-cover shadow-[inset_0_0_0_1px_rgb(var(--fg-rgb)/0.08)]" style={{ width: size, height: size }} />
  ) : (
    <span
      className="grid shrink-0 place-items-center rounded-[26%] bg-accent-soft text-accent shadow-[inset_0_0_0_1px_rgb(var(--fg-rgb)/0.12)]"
      style={{ width: size, height: size, fontSize: size * 0.42, fontWeight: 650 }}
    >
      {Array.from(profile.name)[0]}
    </span>
  );
}

// The reveal script can set data-counting and data-revealed before React
// hydrates. Only the counter and rise elements allow those initial attributes.
function ProfileTile({ profile, stats }: { profile: Profile; stats: [string, string | number][] | null }) {
  const t = useLanguage();
  return (
    <div className="@container flex h-full flex-col justify-between gap-3 p-5 xl:p-7">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="display-heading text-[clamp(2.1rem,9cqi,3.25rem)] font-semibold leading-none [overflow-wrap:anywhere]">{profile.name}</h1>
          <p className="mt-1.5 line-clamp-2 text-sm text-fg-2">{t(profile.subtitle)}</p>
        </div>
        <Avatar profile={profile} />
      </div>
      <div className="min-w-0 space-y-2">
        {profile.bio && <p className="line-clamp-2 max-w-md text-[0.9rem] leading-relaxed text-fg-2">{t(profile.bio)}</p>}
        {profile.techStack.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label={t('技术栈与状态')}>
            {profile.techStack.map((label) => <li key={label} className="chip h-auto! min-h-7 max-w-full py-1 leading-snug! [overflow-wrap:anywhere]">{label}</li>)}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {profile.social.map((s) => (
            <a
              key={s.name}
              href={sitePath(s.href)}
              aria-label={t(s.name)}
              title={t(s.name)}
              target={s.href.startsWith('http') ? '_blank' : undefined}
              rel="noopener"
              data-icon={s.icon}
              className="profile-social press size-9"
            >
              <Icon name={s.icon ?? 'link'} size={19} />
            </a>
          ))}
        </div>
        {stats && (
          <dl className="flex gap-2.5 text-xs tabular-nums text-fg-3 @min-[27rem]:gap-4">
            {stats.map(([k, v]) => (
              <div key={k} className="flex flex-col items-end">
                <dd data-counter suppressHydrationWarning className="text-base text-fg">{typeof v === 'number' ? String(v).padStart(2, '0') : v}</dd>
                <dt>{t(k)}</dt>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}

function EmptyFeed() {
  const t = useLanguage();
  return (
    <div className="flex h-full flex-col items-start justify-center gap-4 p-6 xl:p-7">
      <span className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent">
        <Icon name="book" size={22} />
      </span>
      <h2 className="display-heading text-xl font-semibold">{t('还没有文章')}</h2>
      {import.meta.env.DEV && (
        <div className="w-full space-y-2 text-sm text-fg-2">
          <p>{t('在项目目录另开终端，新建第一篇文章')}</p>
          <code className="block cursor-text select-all rounded-xl bg-accent-soft p-3 text-xs leading-relaxed [overflow-wrap:anywhere]">
            npm run new-post -- hello --title "我的第一篇文章"
          </code>
        </div>
      )}
    </div>
  );
}

function TaxonomyTile({ items, limit, link, type }: {
  items: Props['categories'];
  limit: number;
  link: boolean;
  type: 'categories' | 'tags';
}) {
  const t = useLanguage();
  const categories = type === 'categories';
  const label = categories ? '分类' : '标签';
  return (
    <div className="flex h-full flex-col p-5">
      <header className="mb-3 flex items-center justify-between text-sm font-semibold">
        <span className="flex items-center gap-2 text-fg-2">
          <Icon name={categories ? 'folder' : 'tag'} size={18} className="text-accent" />
          {t(label)}
        </span>
        {link && (
          <a href={sitePath(`/${type}/`)} className="-m-1.5 grid size-8 place-items-center rounded-full text-fg-2 hover:bg-accent-soft hover:text-accent" aria-label={t(`全部${label}`)}>
            <Icon name="arrowUpRight" size={18} />
          </a>
        )}
      </header>
      <ul className={categories ? '-mx-2 min-h-0 flex-1 space-y-0.5 overflow-y-auto p-1' : 'flex flex-wrap content-start gap-2'} data-lenis-prevent={categories ? '' : undefined}>
        {items.slice(0, limit).map(({ name, count }) => {
          const row = categories
            ? 'flex min-h-8 w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-sm text-fg-2'
            : 'chip max-w-full gap-1.5';
          const interactive = `press ${row} hover:bg-accent-soft hover:text-accent`;
          const content = (
            <>
              <span className="truncate">{name}</span>
              <span className="shrink-0 text-xs tabular-nums text-fg-3">{count}</span>
            </>
          );
          return (
            <li key={name} className={categories ? undefined : 'min-w-0 max-w-full'}>
              {link
                ? <a href={taxonomyPath(type, name)} className={interactive}>{content}</a>
                : <span className={row}>{content}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function BentoGrid({ home, posts, moments, categories, tags, profile, postsPage, categoriesPage, tagsPage }: Props) {
  const pinned = posts.filter((post) => post.pinned);
  const tiles: Tile[] = [];
  if (pinned.length === 1) {
    const post = pinned[0];
    tiles.push({ key: `post:${post.slug}`, span: 'sm:col-span-2 row-span-4', flat: true, node: <PostPoster post={post} variant="pinned" priority /> });
  } else if (pinned.length > 1) {
    tiles.push({ key: 'pinned', span: 'sm:col-span-2 row-span-4', bare: true, node: <PinnedStack posts={pinned} interval={home.pinnedInterval} /> });
  }
  if (home.tiles.profile && profile) {
    tiles.push({
      key: 'profile',
      span: 'sm:col-span-2 row-span-3 sm:row-span-2',
      node: <ProfileTile profile={profile} stats={[[ '文章', profile.posts], ['分类', categories.length], ['标签', profile.tagCount]]} />,
    });
  }
  if (profile && !posts.length) {
    tiles.push({
      key: 'empty',
      span: home.tiles.profile ? 'sm:col-span-2 row-span-2' : 'col-span-full row-span-2',
      node: <EmptyFeed />,
    });
  }
  if (home.tiles.categories && categories.length) {
    tiles.push({ key: 'categories', span: 'row-span-2', node: <TaxonomyTile type="categories" items={categories} limit={5} link={categoriesPage} /> });
  }
  if (home.tiles.tags && tags.length && home.tagsLimit > 0) {
    tiles.push({ key: 'tags', span: 'row-span-2', node: <TaxonomyTile type="tags" items={tags} limit={home.tagsLimit} link={tagsPage} /> });
  }
  const ordinary = posts.filter((post) => !post.pinned);

  const showFilter = home.filterBar && postsPage && categories.length > 0;
  return (
    <LazyMotion features={domDrag}>
      {moments && <div suppressHydrationWarning className="rise mb-5" style={{ ['--i' as string]: 1 }}><MomentsPreview {...moments} /></div>}

      {tiles.length > 0 && <div className="relative grid grid-flow-dense auto-rows-[minmax(132px,auto)] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((tile, index) => (
          <div
            key={tile.key}
            suppressHydrationWarning
            className={`rise ${tile.bare ? 'relative' : 'glass glow home-tile relative overflow-hidden'} ${tile.flat ? 'glass-flat' : ''} ${tile.span}`}
            style={{ borderRadius: 24, ['--i' as string]: tile.key === 'profile' ? 0 : index + 2 }}
          >
            {tile.node}
          </div>
        ))}
      </div>}
      {showFilter && (
        <div suppressHydrationWarning className={`rise ${tiles.length ? 'mt-6' : ''}`} style={{ ['--i' as string]: 4 }}>
          <CategoryFilter categories={categories} total={profile?.posts ?? posts.length} limit={home.filterMax} label="首页文章分类" />
        </div>
      )}
      {ordinary.length > 0 && (
        <div className={`grid w-full grid-cols-1 gap-4 sm:grid-cols-2 ${tiles.length || showFilter ? 'mt-6' : ''}`}>
          {ordinary.map((post, index) => (
            <div key={post.slug} suppressHydrationWarning className="home-tile glass glass-flat glow rise aspect-[5/4] min-h-[16.5rem] w-full min-w-0 overflow-hidden sm:aspect-[3/2]" style={{ ['--i' as string]: Math.min(index + 5, 6) }}>
              <PostPoster post={post} variant="wide" priority={pinned.length === 0 && index === 0} />
            </div>
          ))}
        </div>
      )}
    </LazyMotion>
  );
}

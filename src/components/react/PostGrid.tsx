import { PostPoster, type PostCardData } from './PostPoster';

/** 分类页、标签页使用的静态网格 */
export default function PostGrid({ posts }: { posts: PostCardData[] }) {
  const columns = posts.length === 1 ? '' : posts.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3';
  const size = posts.length === 1 ? 'sm:aspect-auto sm:h-[clamp(21rem,38vw,29rem)]'
    : posts.length === 2 ? 'sm:aspect-[3/4] lg:aspect-[6/5]' : 'sm:aspect-[3/4]';
  return (
    <div className={`posts-enter grid grid-cols-1 gap-4 ${columns}`}>
      {posts.map((p, index) => (
        <div
          key={p.slug}
          className={`post-result-card glass glass-flat aspect-[4/5] overflow-hidden rounded-3xl ${size}`}
        >
          <PostPoster post={p} priority={index === 0} variant={posts.length === 1 ? 'wide' : 'tall'} />
        </div>
      ))}
    </div>
  );
}

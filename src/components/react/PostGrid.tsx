import type { PostLite } from '../../lib/posts';
import { PostPoster } from './PostPoster';

/** 分类页、标签页使用的静态网格 */
export default function PostGrid({ posts }: { posts: PostLite[] }) {
  return (
    <div className="posts-enter grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((p) => (
        <div
          key={p.slug}
          className="post-result-card glass glass-flat aspect-[4/5] overflow-hidden rounded-3xl sm:aspect-[3/4]"
        >
          <PostPoster post={p} />
        </div>
      ))}
    </div>
  );
}

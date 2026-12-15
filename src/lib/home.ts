import { homeConfig } from '../config';
import { countBy, getListedPosts, toLite } from './posts';

export async function getHomeFeed() {
  const posts = (await getListedPosts()).filter((post) => post.data.home).map(toLite);
  const pinned = posts.filter((post) => post.pinned).sort((a, b) => b.weight - a.weight || b.date.localeCompare(a.date));
  const ordinary = posts.filter((post) => !post.pinned);
  const configuredSize = Math.floor(homeConfig.postsPerPage);
  const size = Number.isFinite(configuredSize) && configuredSize > 0 ? configuredSize : 12;
  return {
    ordinary,
    pinned,
    size,
    totalPages: Math.max(1, Math.ceil(ordinary.length / size)),
    categories: countBy(posts.map((post) => post.category)),
    tags: countBy(posts.flatMap((post) => post.tags)),
  };
}

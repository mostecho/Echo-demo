import { homeConfig } from '../config';
import { countBy, getListedPosts, getPosts, toLite } from './posts';

export async function getHomeFeed() {
  const local = (await getListedPosts()).filter((post) => post.data.home).map(toLite);
  const externalPinned = (await getPosts())
    .filter((post) => post.data.external && post.data.home && post.data.pinned)
    .map(toLite);
  const pinned = [...local.filter((post) => post.pinned), ...externalPinned]
    .sort((a, b) => b.weight - a.weight || b.date.localeCompare(a.date));
  const ordinary = local.filter((post) => !post.pinned);
  const configuredSize = Math.floor(homeConfig.postsPerPage);
  const size = Number.isFinite(configuredSize) && configuredSize > 0 ? configuredSize : 12;
  return {
    ordinary,
    pinned,
    articles: local.length,
    size,
    totalPages: Math.max(1, Math.ceil(ordinary.length / size)),
    categories: countBy(local.map((post) => post.category)),
    tags: countBy(local.flatMap((post) => post.tags)),
  };
}

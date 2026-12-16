import { homeConfig } from '../config';
import { countBy, getPosts, toLite } from './posts';

export async function getHomeFeed() {
  const visible = (await getPosts()).filter((post) => post.data.home && !post.data.hidden);
  const local = visible.filter((post) => !post.data.external).map(toLite);
  const pinned = visible.filter((post) => post.data.pinned)
    .sort((a, b) => b.data.weight - a.data.weight || b.data.date.valueOf() - a.data.date.valueOf())
    .map(toLite);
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

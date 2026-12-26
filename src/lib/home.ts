import { homeConfig } from '../config';
import { countBy, getPosts, toLite } from './posts';

export async function getHomeFeed() {
  // getPosts 已按日期倒序排列。同权重保持原顺序，每篇只计算一次摘要和阅读时间。
  const visible = (await getPosts())
    .filter(({ data }) => data.home && !data.hidden && (!data.external || data.pinned))
    .map(toLite);
  const local = visible.filter((post) => !post.external);
  const pinned = visible.filter((post) => post.pinned).sort((a, b) => b.weight - a.weight);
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

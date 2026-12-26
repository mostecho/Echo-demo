import { momentHref, postPath } from '../lib/paths';
import { pagesConfig } from '../config';
import { search } from '../lib/config-defaults';
import { getListedPosts, getMoments, toPlainText } from '../lib/posts';

/** 三种搜索共用的公开记录。加密文章仅提供公开元数据。 */
export async function GET() {
  if (!search.enable) return Response.json([]);
  const posts = await getListedPosts();
  const moments = search.moments && pagesConfig.moments.enable ? await getMoments() : [];
  const docs = [
    ...posts.map((p) => ({
      id: `post:${p.id}`,
      type: 'post',
      title: p.data.title,
      url: postPath(p.id),
      description: p.data.encrypted ? '' : p.data.description,
      category: p.data.category,
      tags: p.data.tags,
      date: p.data.date.toISOString().slice(0, 10),
      text: p.data.encrypted ? '' : toPlainText(p.body ?? '').slice(0, search.indexChars),
    })),
    ...moments.map((m) => {
      const text = toPlainText(m.body ?? '');
      return {
        id: `moment:${m.id}`,
        type: 'moment',
        title: text.slice(0, 28) || '说说',
        url: momentHref(m.id),
        description: '',
        category: '说说',
        tags: m.data.mood ? [m.data.mood] : [],
        date: m.data.date.toISOString().slice(0, 10),
        text: text.slice(0, search.indexChars),
      };
    }),
  ];
  return Response.json(docs);
}

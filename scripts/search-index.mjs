import { readFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export async function buildSearchIndex(directory) {
  const settingsFile = new URL('search-settings.json', directory);
  const { provider, missing } = JSON.parse(await readFile(settingsFile, 'utf8'));
  await rm(settingsFile);

  const recordsFile = new URL('search.json', directory);
  const syncing = process.env.BLOG_ALGOLIA_SYNC === '1';
  if (syncing && provider !== 'algolia') throw new Error('请先启用 Algolia 搜索，再运行 node scripts/sync-algolia.mjs。');

  if (provider === 'local' || provider === 'disabled') return;
  if (provider === 'algolia') {
    if (missing.length) throw new Error(`Algolia 搜索缺少配置：${missing.join('、')}`);
    if (!syncing) await rm(recordsFile);
    return;
  }
  if (provider !== 'pagefind') throw new Error(`未知的搜索服务：${provider}。请选择 local、pagefind 或 algolia。`);

  const records = JSON.parse(await readFile(recordsFile, 'utf8'));
  // Only the shared public records are indexed. The HTML may contain unlisted posts.
  const { createIndex, close } = await import('pagefind');
  try {
    const { index, errors } = await createIndex({ forceLanguage: 'zh' });
    if (!index) throw new Error(`Pagefind 初始化失败：${errors.join('；')}`);
    for (const { id, type, title, url, description, category, tags, text } of records) {
      const result = await index.addCustomRecord({
        url,
        language: 'zh',
        content: [title, category, tags.join(' '), description, text].join('\n'),
        meta: { id, type, title, description, category },
      });
      if (result.errors.length) throw new Error(result.errors.join('；'));
    }
    const result = await index.writeFiles({ outputPath: fileURLToPath(new URL('pagefind/', directory)) });
    if (result.errors.length) throw new Error(result.errors.join('；'));
  } finally {
    await close();
  }
  await rm(recordsFile);
  console.log(`Pagefind 已索引 ${records.length} 条内容。`);
}

// A free Algolia index accepts individual records under 10 KB.
export function fitAlgoliaRecord(doc) {
  const record = { ...doc, objectID: doc.id };
  const maxBytes = 9500;
  const size = () => Buffer.byteLength(JSON.stringify(record));
  if (size() <= maxBytes) return record;

  const characters = Array.from(record.text);
  record.text = '';
  if (size() > maxBytes) throw new Error(`Algolia 记录 ${record.objectID} 的元数据超过大小上限。`);

  let low = 0;
  let high = characters.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    record.text = characters.slice(0, middle).join('');
    if (size() <= maxBytes) low = middle;
    else high = middle - 1;
  }
  record.text = characters.slice(0, low).join('');
  return record;
}

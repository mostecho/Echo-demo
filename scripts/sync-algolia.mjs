import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { searchClient } from '@algolia/client-search';
import { fitAlgoliaRecord } from './search-index.mjs';
import { readBuildEnv } from './site-settings.mjs';

try {
  const env = readBuildEnv();
  const appId = env.PUBLIC_ALGOLIA_APP_ID?.trim();
  const indexName = env.PUBLIC_ALGOLIA_INDEX_NAME?.trim();
  const adminKey = env.ALGOLIA_ADMIN_API_KEY?.trim();
  if (!appId || !indexName || !adminKey) {
    throw new Error('请设置 PUBLIC_ALGOLIA_APP_ID、PUBLIC_ALGOLIA_INDEX_NAME 和 ALGOLIA_ADMIN_API_KEY。');
  }
  if (adminKey === env.PUBLIC_ALGOLIA_SEARCH_KEY?.trim()) {
    throw new Error('PUBLIC_ALGOLIA_SEARCH_KEY 必须使用单独的 Search-Only API Key。');
  }

  // Build current content, including removals, in a disposable directory.
  const directory = mkdtempSync(join(process.cwd(), 'node_modules', '.monstecho-search-'));
  let objects;
  try {
    execFileSync(process.execPath, ['scripts/build.mjs', '--out-dir', directory], {
      env: { ...process.env, BLOG_ALGOLIA_SYNC: '1' },
      stdio: 'inherit',
    });
    const records = JSON.parse(readFileSync(join(directory, 'search.json'), 'utf8'));
    objects = records.map(fitAlgoliaRecord);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }

  const client = searchClient(appId, adminKey);
  const index = { indexName };
  if (!await client.indexExists(index)) {
    const { taskID } = await client.setSettings({
      ...index,
      indexSettings: { searchableAttributes: ['title', 'tags', 'category', 'description', 'text'] },
    });
    await client.waitForTask({ ...index, taskID });
  }
  await client.replaceAllObjects({ ...index, objects });
  console.log(`已同步 ${objects.length} 条搜索记录到 ${indexName}。`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

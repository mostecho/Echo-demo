/** @param {{ enable: boolean, provider: string, algolia: {appId: string, searchKey: string, indexName: string} }} search */
export function searchSettings({ enable, provider, algolia }) {
  const missing = [
    [algolia.appId, 'PUBLIC_ALGOLIA_APP_ID'],
    [algolia.searchKey, 'PUBLIC_ALGOLIA_SEARCH_KEY'],
    [algolia.indexName, 'PUBLIC_ALGOLIA_INDEX_NAME'],
  ].filter(([value]) => !value?.trim()).map(([, key]) => key);
  return { provider: enable ? provider : 'disabled', missing };
}

/** @param {ReturnType<typeof searchSettings>} config */
export function searchProblem({ provider, missing }) {
  if (!['disabled', 'local', 'pagefind', 'algolia'].includes(provider))
    return '未知的搜索服务：' + provider + '。请选择 local、pagefind 或 algolia。';
  if (provider === 'algolia' && missing.length) return 'Algolia 搜索缺少配置：' + missing.join('、');
}

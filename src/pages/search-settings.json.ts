import { search } from '../lib/config-defaults';

/** 构建脚本读取后删除，不暴露服务配置。 */
export function GET() {
  const { enable, provider, algolia } = search;
  const missing = [
    [algolia.appId, 'PUBLIC_ALGOLIA_APP_ID'],
    [algolia.searchKey, 'PUBLIC_ALGOLIA_SEARCH_KEY'],
    [algolia.indexName, 'PUBLIC_ALGOLIA_INDEX_NAME'],
  ].filter(([value]) => !value).map(([, key]) => key);
  return Response.json({ provider: enable ? provider : 'disabled', missing });
}

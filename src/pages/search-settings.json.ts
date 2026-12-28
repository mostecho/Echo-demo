import { search } from '../lib/config-defaults';
import { searchSettings } from '../lib/search-settings.mjs';

/** 仅输出服务名称及缺失项，不包含凭据。 */
export function GET() {
  return Response.json(searchSettings(search));
}

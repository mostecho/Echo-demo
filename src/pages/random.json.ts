import { navConfig } from '../config';
import { randomSlugs } from '../lib/nav';

/** Share the same public-only pool across pages of large archives. */
export async function GET() {
  return Response.json(navConfig.tools.random ? await randomSlugs() : []);
}

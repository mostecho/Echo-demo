// 配置体检：npm run doctor
// 检查环境变量、文章 Front Matter、封面和评论的必填项，有错误时以非零状态退出。
import fs from 'node:fs';
import path from 'node:path';
import { scanPosts } from './content-ids.mjs';
import { commentProblems, commentSettings } from '../src/lib/comment-settings.mjs';
import { readBuildEnv, resolveSite } from './site-settings.mjs';

const results = [];
const ok = (m) => results.push(['ok', m]);
const warn = (m) => results.push(['warn', m]);
const err = (m) => results.push(['err', m]);

const [major, minor, patch] = process.versions.node.split('.').map(Number);
const supportedNode = major > 22 || (major === 22 && (minor > 23 || (minor === 23 && patch >= 4)));
supportedNode ? ok(`Node ${process.versions.node}`) : err(`Node 版本过低（${process.versions.node}），需要 22.23.4 或更高；使用 nvm 的用户可运行 nvm install 和 nvm use`);

const production = process.argv.includes('--production');
const env = readBuildEnv();
fs.existsSync(path.join('src', 'config.ts')) ? ok('src/config.ts') : err('找不到 src/config.ts');
try {
  const site = resolveSite(env.SITE_URL, { required: production });
  if (site.configured) ok(`站点地址 ${site.url}（部署路径 ${site.base}）`);
  else warn('没有设置 SITE_URL：可在本地预览，正式构建前必须设置。');
} catch (e) { err(e.message); }

/* 评论 */
const comments = commentSettings((key, fallback = '') => env[key]?.trim() || fallback);
const problems = commentProblems(comments);
if (problems.length) {
  for (const problem of problems) (production ? err : warn)(`评论 ${comments.provider}：${problem}（评论不会显示）`);
} else ok(comments.provider === 'none' ? '评论已关闭' : `评论 ${comments.provider}`);

/* 文章 */
const seen = new Map();
let count = 0;
for (const { entry, data: fm, id, error } of scanPosts()) {
  count++;
  if (error) { err(`${entry}：${error}`); continue; }
  if (!fm.title) err(`${entry}：缺少 title`);
  if (!fm.date && !fm.published) err(`${entry}：缺少 date（或 published）`);
  if (fm.encrypted && !fm.password) err(`${entry}：encrypted 为 true 但没有 password`);
  const cover = fm.cover ?? fm.image;
  if (typeof cover === 'string' && /^\/(?!\/)/.test(cover) && !fs.existsSync(path.join('public', cover))) warn(`${entry}：封面不存在 public${cover}`);
  if (!id || id.split('/').some((part) => !part || part === '.' || part === '..') || /[\\?#%]/.test(id)) err(`${entry}：无效的文章地址（${id}）`);
  if (seen.has(id)) err(`${entry}：地址与 ${seen.get(id)} 重复（${id}）`);
  seen.set(id, entry);
}
ok(`${count} 篇文章`);

const icon = { ok: '  ✔', warn: '  ⚠', err: '  ✖' };
for (const [k, m] of results) console.log(`${icon[k]} ${m}`);
const errors = results.filter(([k]) => k === 'err').length;
const warns = results.filter(([k]) => k === 'warn').length;
console.log(`\n${errors} 个错误，${warns} 个提醒`);
process.exit(errors ? 1 : 0);

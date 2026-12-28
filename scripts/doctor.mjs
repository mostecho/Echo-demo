// 配置体检：npm run doctor
// 检查环境变量、文章 Front Matter、封面和评论的必填项，有错误时以非零状态退出。
import { searchProblem } from '../src/lib/search-settings.mjs';
import { editor } from './settings/model.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { dateErrors, postRouteErrors, scanMoments, scanPosts } from './content-ids.mjs';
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
const env = readBuildEnv(production ? 'production' : 'development');
if (env.searchSettings) {
  const problem = searchProblem(env.searchSettings);
  if (problem) (production ? err : warn)(problem);
}
if (env.PUBLIC_BLOG_THEME?.trim() && !['dark', 'light', 'system'].includes(env.PUBLIC_BLOG_THEME.trim()))
  warn('PUBLIC_BLOG_THEME 只能是 dark、light 或 system，当前值将被忽略。');
// Panel constraints are guidance for hand-written configs. Astro checks their actual types.
try {
  const { fields, issues } = editor().read();
  const checked = fields.filter(field => field.value !== undefined).length;
  ok(`主题配置已检查 ${checked} 项，跳过 ${fields.length - checked} 项只读设置`);
  for (const { file, label, id, reason } of issues) warn(`${file} · ${label}（${id}）${reason}`);
} catch (error) {
  err(error.message);
}
try {
  const site = resolveSite(env.SITE_URL, { required: production });
  if (site.configured) ok(`站点地址 ${site.url}（部署路径 ${site.base}）`);
  else ok('本地可直接预览。GitHub Pages 自动提供发布地址，其他平台可在面板填写或设置 SITE_URL。');
} catch (e) { err(e.message); }

/* 评论 */
const comments = commentSettings((key, fallback = '') => env[key]?.trim() || fallback);
const problems = commentProblems(comments);
if (problems.length) {
  for (const problem of problems) (production ? err : warn)(`评论 ${comments.provider}：${problem}（评论不会显示）`);
} else ok(comments.provider === 'none' ? '评论已关闭' : `评论 ${comments.provider}`);

/* 文章 */
const posts = [...scanPosts()];
const moments = [...scanMoments()];
for (const problem of [...postRouteErrors(posts), ...dateErrors(posts), ...dateErrors(moments, true)]) err(problem);
for (const { entry, data: fm, error } of posts) {
  if (error) continue;
  if (!fm.title) err(`${entry}：缺少 title`);
  if (fm.encrypted && !fm.password) err(`${entry}：encrypted 为 true 但没有 password`);
  const cover = fm.cover ?? fm.image;
  if (typeof cover === 'string' && /^\/(?!\/)/.test(cover) && !fs.existsSync(path.join('public', cover))) warn(`${entry}：封面不存在 public${cover}`);
}
ok(`${posts.length} 篇文章，${moments.length} 条说说`);

const icon = { ok: '  ✔', warn: '  ⚠', err: '  ✖' };
for (const [k, m] of results) console.log(`${icon[k]} ${m}`);
const errors = results.filter(([k]) => k === 'err').length;
const warns = results.filter(([k]) => k === 'warn').length;
console.log(`\n${errors} 个错误，${warns} 个提醒`);
process.exit(errors ? 1 : 0);

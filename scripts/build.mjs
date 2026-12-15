import { build } from 'astro';
import { readBuildEnv, resolveSite } from './site-settings.mjs';
import { commentProblems, commentSettings } from '../src/lib/comment-settings.mjs';

try {
  const preview = process.argv.slice(2).includes('--local');
  const env = readBuildEnv();
  resolveSite(env.SITE_URL, { required: !preview });
  if (!preview) {
    const comments = commentSettings((key, fallback = '') => env[key]?.trim() || fallback);
    const problems = commentProblems(comments);
    if (problems.length) throw new Error(`评论 ${comments.provider}：${problems.join('；')}`);
  }
  process.env.BLOG_BUILD_MODE = 'production';
  process.env.BLOG_LOCAL_PREVIEW = preview ? '1' : '0';
  const index = process.argv.indexOf('--out-dir');
  const outDir = index < 0 ? undefined : process.argv[index + 1];
  if (index >= 0 && (!outDir || outDir.startsWith('--'))) throw new Error('--out-dir 需要指定输出目录。');
  await build({ mode: 'production', ...(outDir ? { outDir } : {}) });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

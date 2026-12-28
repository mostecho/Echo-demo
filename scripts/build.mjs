import { execFileSync } from 'node:child_process';
import { searchProblem } from '../src/lib/search-settings.mjs';
import { stagedBuild } from './staged-build.mjs';
import { build } from 'astro';
import { readBuildEnv, resolveSite } from './site-settings.mjs';
import { commentProblems, commentSettings } from '../src/lib/comment-settings.mjs';

try {
  const preview = process.argv.slice(2).includes('--local');
  const env = readBuildEnv();
  resolveSite(env.SITE_URL, { required: !preview });
  const searchError = env.searchSettings && searchProblem(env.searchSettings);
  if (searchError) throw new Error(searchError);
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
  if (outDir) {
    // Integration tests and Algolia manage their own isolated directories.
    await build({ mode: 'production', outDir });
  } else {
    await stagedBuild(process.cwd(), async next => {
      await build({ mode: 'production', outDir: next });
      execFileSync(process.execPath, ['scripts/check-output.mjs', '--out-dir', next, ...(preview ? ['--local'] : [])], { stdio: 'inherit' });
    });
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

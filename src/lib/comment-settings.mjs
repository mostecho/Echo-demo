// Shared by the Astro configuration and deployment preflight.
/** @param {(key: string, fallback?: string) => string} env */
export function commentSettings(env, defaults = { provider: 'none', envId: '', region: '' }) {
  return {
    provider: env('PUBLIC_COMMENT_PROVIDER', defaults.provider).trim().toLowerCase() || 'none',
    twikoo: {
      envId: env('PUBLIC_TWIKOO_ENV_ID', defaults.envId).trim(),
      region: env('PUBLIC_TWIKOO_REGION', defaults.region).trim(),
    },
  };
}

/** @param {ReturnType<typeof commentSettings>} config */
export function commentProblems({ provider, twikoo: { envId } }) {
  if (provider === 'none') return [];
  if (provider !== 'twikoo') return ['未知评论服务：' + provider];
  if (!envId) return ['缺少 PUBLIC_TWIKOO_ENV_ID'];
  if (/^[a-z0-9][a-z0-9_-]*$/i.test(envId)) return [];
  try {
    const url = new URL(envId);
    if (['http:', 'https:'].includes(url.protocol) && envId.includes('://') && !url.username && !url.password && !url.hash) return [];
  } catch {}
  return ['PUBLIC_TWIKOO_ENV_ID 应为 HTTP(S) 函数地址或腾讯云环境 ID'];
}

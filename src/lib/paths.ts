const prefix = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Apply the Astro mount path to a theme-local root URL. Leave relative and external URLs alone. */
export function sitePath(url: string): string;
export function sitePath(url: string | undefined): string | undefined;
export function sitePath(url: string | undefined): string | undefined {
  return url && /^\/(?!\/)/.test(url) ? `${prefix}${url}` : url;
}

/** Convert a browser pathname to the theme's logical pathname. */
export function logicalPath(path: string): string {
  if (!prefix) return path;
  return path === prefix ? '/' : path.startsWith(`${prefix}/`) ? path.slice(prefix.length) : path;
}

export function siteHome(origin: URL | string = import.meta.env.SITE): URL {
  return new URL(sitePath('/'), origin);
}

export const postPath = (slug: string) => sitePath(`/posts/${slug.split('/').map(encodeURIComponent).join('/')}/`);
/** Escape characters that cannot survive both route matching and filesystem paths. */
export const taxonomySlug = (name: string) =>
  name.replace(/[%~/\\?#<>:"|*]|[. ]$/g, (char) => '~' + char.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));

export const taxonomyPath = (type: 'categories' | 'tags' | 'series', name: string) =>
  sitePath(`/${type}/${encodeURI(taxonomySlug(name))}/`);
export const postsPath = (category?: string | null) => sitePath(category ? `/posts/?${new URLSearchParams({ category })}` : '/posts/');
export const homePagePath = (page: number) => sitePath(page === 1 ? '/' : `/page/${page}/`);
export const momentAnchor = (id: string) => `moment-${id}`;
export const momentHref = (id: string) => sitePath(`/moments/#${encodeURIComponent(momentAnchor(id))}`);

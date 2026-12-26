/** Compare logical paths without altering the query or hash on the rendered link. */
export function linkPath(href: string): string {
  return href.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
}

export function visibleLink(href: string, disabled: ReadonlySet<string>): boolean {
  if (!href.startsWith('/') || href.startsWith('//')) return true;
  const path = linkPath(href);
  if (disabled.has(path)) return false;

  // Taxonomy details depend on their index switch. Individual posts remain available.
  const section = path.split('/')[1];
  return !['categories', 'tags', 'series'].includes(section) || !disabled.has('/' + section);
}

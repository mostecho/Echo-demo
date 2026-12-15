export default function remarkSitePaths({ base }) {
  const prefix = base.replace(/\/$/, '');
  const resolve = (value) => typeof value === 'string' && /^\/(?!\/)/.test(value) ? `${prefix}${value}` : value;
  const visit = (node) => {
    if (['link', 'image', 'definition'].includes(node.type)) node.url = resolve(node.url);
    if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
      for (const attr of node.attributes ?? []) {
        if (attr.type === 'mdxJsxAttribute' && ['href', 'src', 'poster'].includes(attr.name)) attr.value = resolve(attr.value);
      }
    }
    for (const child of node.children ?? []) visit(child);
  };
  return visit;
}

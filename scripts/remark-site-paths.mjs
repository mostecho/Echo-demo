/** Apply the deployment prefix to local Markdown links and literal MDX attributes. */
export default function sitePaths({ base }) {
  const prefix = base.replace(/\/$/, '');
  const local = (url) => typeof url === 'string' && /^\/(?!\/)/.test(url);
  function link(node, ctx) {
    if (local(node.url)) ctx.setField(node, 'url', prefix + node.url);
  }
  function jsx(node, ctx) {
    for (const { name, value } of node.attributes ?? []) {
      if (['href', 'src', 'poster'].includes(name) && local(value)) ctx.setAttribute(node, name, prefix + value);
    }
  }
  return {
    name: `echo-paths:${prefix}`,
    link, image: link, definition: link,
    mdxJsxFlowElement: jsx, mdxJsxTextElement: jsx,
  };
}

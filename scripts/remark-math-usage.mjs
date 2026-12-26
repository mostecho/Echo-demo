import katex from 'katex';
import { htmlToHast } from 'satteri';

// Sätteri marks both inline and block formulas as language-math code.
export default function math() {
  return {
    name: 'echo-math',
    element: {
      filter: ['code'],
      visit(node, ctx) {
        if (!node.properties?.className?.includes('language-math')) return;
        const parent = ctx.parent(node);
        const displayMode = parent?.tagName === 'pre';
        const html = katex.renderToString(ctx.textContent(node).trimEnd(), { displayMode, throwOnError: false });
        // MDX needs elements, including MathML, instead of a raw HTML node.
        ctx.replaceNode(displayMode ? parent : node, htmlToHast(html, { fragment: true }).children);
        ctx.data.astro.frontmatter.themeHasMath = true;
      },
    },
  };
}

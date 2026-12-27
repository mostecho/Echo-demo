import mermaid from 'mermaid';
import elkLayouts from '@mermaid-js/layout-elk';

// Run only in the Markdown pipeline. ELK is imported only for diagrams requesting it.
mermaid.registerLayoutLoaders(elkLayouts);
mermaid.initialize({
  startOnLoad: false,
  securityLevel: 'strict',
  theme: 'neutral',
  layout: 'layered',
  secure: ['secure', 'securityLevel', 'startOnLoad', 'maxTextSize', 'suppressErrorRendering'],
  suppressErrorRendering: true,
});

// Keep styles and IDs isolated per image, even in a feed with repeated diagrams.
// The SVG stays in the article so encrypted posts have no public diagram assets.
export default function diagrams() {
  return {
    name: 'echo-diagrams-v2',
    element: {
      filter: ['div'],
      visit(node, ctx) {
        const title = node.properties?.dataAwDiagram;
        if (!title) return;
        const source = ctx.textContent(node);
        return renderDiagram(source, title);
      },
    },
  };
}

async function renderDiagram(source, title) {
  const properties = { className: ['aw-output'], dataAwOutput: '' };
  try {
    const { svg } = await mermaid.render('echo-diagram', source);
    const box = /\bviewBox="([^"]+)"/.exec(svg)?.[1].split(/\s+/).map(Number);
    const size = box?.length === 4 && box[2] > 0 && box[3] > 0
      ? { width: Math.ceil(box[2]), height: Math.ceil(box[3]) } : {};
    const image = {
      type: 'element', tagName: 'img', children: [],
      properties: {
        className: ['aw-diagram'], alt: title, ...size, decoding: 'async',
        ...(!/\b(?:theme|themeVariables|style|classDef|linkStyle|fill|stroke)\b/i.test(source) && { dataNeutral: '' }),
        src: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'),
      },
    };
    return { type: 'element', tagName: 'div', properties, children: [image] };
  } catch (error) {
    console.warn(`[Echo] 流程图「${title}」未生成`, error.message);
    return {
      type: 'element', tagName: 'p', properties: { className: ['aw-error'] },
      children: [{ type: 'text', value: '流程图未生成，请展开源码检查语法。' }],
    };
  }
}

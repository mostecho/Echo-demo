// Read only the theme's fixed icon set. Never evaluate project JSX.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { glyphs } from '../../src/lib/lucide.mjs';
import { github, x } from '../../src/lib/brand-icons.mjs';

const brands = { github, x };

export function symbols(keys) {
  const entries = keys
    .filter((k) => /^[a-z][a-zA-Z]*$/.test(k))
    .map((key) => {
      if (Object.hasOwn(brands, key)) {
        const { viewBox, path } = brands[key];
        return `<symbol id="${key}" viewBox="${viewBox}"><path fill="currentColor" d="${path}"/></symbol>`;
      }
      const glyph = Object.hasOwn(glyphs, key) && glyphs[key];
      if (!glyph) return '';
      const svg = renderToStaticMarkup(createElement(glyph, { width: 24, height: 24, strokeWidth: 1.7 }));
      return `<symbol id="${key}" viewBox="0 0 24 24">${svg}</symbol>`;
    });
  return '<svg xmlns="http://www.w3.org/2000/svg">' + entries.join('') + '</svg>';
}

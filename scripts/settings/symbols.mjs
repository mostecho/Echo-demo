// Read only the theme's fixed icon set. Never evaluate project JSX.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { glyphs } from '../../src/lib/lucide.mjs';
import { github, x } from '../../src/lib/brand-icons.mjs';

const brands = { github, x };

// The settings panel keeps its own identity when the blog owner replaces public/favicon.svg.
export const echoMark = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="Echo"><style>@media(prefers-color-scheme:dark){path{fill:#fffcf5}circle{fill:#ff6336}}</style><g transform="rotate(-90 50 50)"><path fill="#161619" fill-rule="evenodd" d="M5 78.5V40.2C5 23.1 15.4 12 31.9 12C39.5 12 45.7 14.7 50 19.6C54.3 14.7 60.5 12 68.1 12C84.6 12 95 23.1 95 40.2V78.5A8.9 8.9 0 0 1 77.2 78.5V39.7C77.2 33 73.9 29.2 68.1 29.2C62.7 29.2 59.3 33 59.3 39.7L58.3 52.5C57.9 57.7 54.8 60.8 50 60.8C45.2 60.8 42.1 57.7 41.7 52.5L40.7 39.7C40.7 33 37.3 29.2 31.9 29.2C26.1 29.2 22.8 33 22.8 39.7V78.5A8.9 8.9 0 0 1 5 78.5Z"/><circle cx="50" cy="78.5" r="9.55" fill="#ff592f"/></g></svg>';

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

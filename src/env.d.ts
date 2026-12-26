/// <reference path="../.astro/types.d.ts" />

declare const __BLOG_PUBLISH__: boolean;

declare module 'twikoo/dist/twikoo.nocss.js';

declare module 'abcjs/src/api/abc_tunebook_svg.js' {
  import { renderAbc } from 'abcjs';
  export default renderAbc;
}

declare module '*/mermaid?retry' {
  export { default } from 'mermaid';
}

declare module 'chart.js/auto?retry' {
  export { default } from 'chart.js/auto';
}

declare module 'abcjs/src/api/abc_tunebook_svg.js?retry' {
  export { default } from 'abcjs/src/api/abc_tunebook_svg.js';
}

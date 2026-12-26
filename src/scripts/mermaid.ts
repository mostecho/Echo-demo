import mermaid from 'mermaid';
import elkLayouts from '@mermaid-js/layout-elk';

// Loaded on first click. The loaders only fetch ELK when a diagram requests it.
mermaid.registerLayoutLoaders(elkLayouts);
mermaid.initialize({
  startOnLoad: false,
  securityLevel: 'strict',
  theme: 'neutral',
  layout: 'layered',
  secure: ['secure', 'securityLevel', 'startOnLoad', 'maxTextSize', 'suppressErrorRendering'],
  suppressErrorRendering: true,
});

export default mermaid;

import { icons as catalog } from '@iconify-json/devicon';

const aliases: Record<string, string> = {
  'c++': 'cplusplus',
  'c#': 'csharp',
  'f#': 'fsharp',
  js: 'javascript',
  ts: 'typescript',
  node: 'nodejs',
  css: 'css3',
  html: 'html5',
  golang: 'go',
  postgres: 'postgresql',
  'visual studio code': 'vscode',
  'vs code': 'vscode',
  'tailwind css': 'tailwindcss',
};

export function skillIcons(label: string) {
  return label.split(/\s*(?:&|\/)\s*/).flatMap((part) => {
    const name = part.normalize('NFKC').trim().toLowerCase();
    const key = Object.hasOwn(aliases, name) ? aliases[name] : name.replace(/[.\s]/g, '');
    const names = key.endsWith('js') ? [key, key.slice(0, -2)] : [key];
    const candidates = names.flatMap((name) => [name, `${name}-original`, `${name}-plain`, `${name}-line`]);
    const match = candidates.find((id) => Object.hasOwn(catalog.icons, id));
    if (!match) return [];
    const icon = catalog.icons[match];
    return [{ key: match.replace(/-(original|plain|line)$/, ''), body: icon.body, width: icon.width ?? catalog.width ?? 16, height: icon.height ?? catalog.height ?? 16 }];
  });
}

import ts from 'typescript';

const shapes = {
  menu: ['label', 'icon', 'href', 'enable', 'children'],
  child: ['label', 'icon', 'href'],
  social: ['name', 'icon', 'href', 'rail'],
  journey: ['title', 'period', 'track', 'color', 'detail', 'icon', 'href'],
};

// No evaluation of author code. Unknown keys, spreads and dynamic values stay read-only.
export function readLinks(node, type) {
  if (!ts.isArrayLiteralExpression(node)) return;
  const list = [];
  for (const element of node.elements) {
    if (!ts.isObjectLiteralExpression(element)) return;
    const item = {};
    for (const prop of element.properties) {
      if (!ts.isPropertyAssignment(prop)) return;
      const key = prop.name.text;
      if (!shapes[type].includes(key) || Object.hasOwn(item, key)) return;
      const value = prop.initializer;
      if (key === 'children') {
        item.children = readLinks(value, 'child');
        if (!item.children) return;
      } else if (key === 'rail' || key === 'enable') {
        if (![ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(value.kind)) return;
        item[key] = value.kind === ts.SyntaxKind.TrueKeyword;
      } else if (ts.isStringLiteralLike(value)) item[key] = value.text;
      else return;
    }
    list.push(item);
  }
  return list;
}

export function validLink(value, social = false) {
  // eslint-disable-next-line no-control-regex -- reject control characters in URLs
  if (typeof value !== 'string' || /[\s\\\u0000-\u001f]/u.test(value)) return false;
  if (/^\/(?!\/)/.test(value)) return true;
  if (social && /^(?:mailto|tel):.+$/i.test(value)) return true;
  if (!/^https?:\/\/[^/]/i.test(value)) return false;
  const url = URL.parse(value);
  return !!url && !url.username && !url.password;
}

export function checkLinks(list, type, icons, reject) {
  if (!Array.isArray(list)) reject('需要一个列表。');
  const seen = new Set();
  for (const item of list) {
    if (!item || typeof item !== 'object' || Object.keys(item).some((k) => !shapes[type].includes(k)))
      reject('包含不支持的字段。');
    if (type === 'journey') {
      if (typeof item.title !== 'string' || !item.title.trim()) reject('请填写经历标题。');
      if (typeof item.period !== 'string' || !item.period.trim()) reject('请填写经历时间。');
      if ('color' in item && (typeof item.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(item.color))) reject('请选择有效的经历颜色。');
      if ('track' in item && !['above', 'below'].includes(item.track)) reject('请选择有效的时间轴位置。');
      if ('detail' in item && typeof item.detail !== 'string') reject('说明需要文本。');
      if ('icon' in item && !icons.includes(item.icon)) reject('请选择有效图标。');
      if ('href' in item && item.href !== '' && !validLink(item.href)) reject('请填写站内路径或完整网址。');
      continue;
    }
    const name = type === 'social' ? item.name : item.label;
    if (typeof name !== 'string' || !name.trim()) reject('名称不能为空。');
    if (seen.has(name.trim())) reject('同级名称重复：' + name);
    seen.add(name.trim());
    if ((type === 'menu' || item.icon !== undefined) && !icons.includes(item.icon)) reject('请选择有效图标。');
    for (const key of ['enable', 'rail'])
      if (key in item && typeof item[key] !== 'boolean') reject('开关值无效。');
    if ('children' in item) {
      if (!item.children?.length) reject('请给「' + name + '」添加子菜单。');
      checkLinks(item.children, 'child', icons, reject);
    }
    if ((!item.children || 'href' in item) && !validLink(item.href, type === 'social'))
      reject('「' + name + '」的地址无效。站内路径以 / 开头，外链请填写完整网址。');
  }
}

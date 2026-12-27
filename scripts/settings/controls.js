/* global $, make, journeyDates, journeyPreview, journeyColor */
/* exported palette, linksControl */
// Browser-only controls. All author input is assigned as text, never markup.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
reduced.addEventListener('change', () => {
  if (reduced.matches) document.getAnimations().forEach((animation) => animation.cancel());
});
function tween(el, frames, duration = 320, delay = 0) {
  if (!el || reduced.matches) return;
  return el.animate(frames, { duration, delay, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
}
function lift(el, delay = 0) {
  tween(
    el,
    [
      { opacity: 0, transform: 'translateY(12px) scale(.992)' },
      { opacity: 1, transform: 'none' },
    ],
    390,
    delay,
  );
}

function palette(f, value, change) {
  const wrap = make('div', null, 'palette');
  const swatches = make('div', null, 'swatches');
  const range = make('input');
  range.type = 'range';
  const amount = make('input');
  amount.type = 'number';
  amount.id = f.id;
  range.setAttribute('aria-label', f.label + '滑杆');
  for (const input of [range, amount]) {
    input.min = f.min;
    input.max = f.max;
    input.step = f.type === 'size' ? 0.0625 : 1;
    input.value = value;
    input.oninput = () => update(input.value === '' ? null : input.valueAsNumber, input);
  }
  const sample = make('div', null, 'sample');
  const presets =
    f.type === 'hue'
      ? [
          [32, '朱砂'],
          [68, '琥珀'],
          [146, '苔绿'],
          [188, '青瓷'],
          [245, '海蓝'],
          [285, '鸢尾'],
          [352, '玫瑰'],
        ]
      : [
          [0.875, '14'],
          [1, '16'],
          [1.0625, '17'],
          [1.125, '18'],
          [1.25, '20'],
          [1.5, '24'],
        ];
  for (const [val, name] of presets) {
    const b = make('button', f.type === 'hue' ? '' : name);
    b.title = f.type === 'hue' ? name + ' · ' + val + '°' : name + ' px';
    b.setAttribute('aria-label', b.title);
    if (f.type === 'hue') b.style.setProperty('--color', 'oklch(66% .18 ' + val + ')');
    b.onclick = () => update(val);
    swatches.append(b);
  }
  function update(val, source) {
    if (source !== amount) amount.value = val ?? '';
    if (source !== range && val !== null) range.value = val;
    [...swatches.children].forEach((b, i) => b.setAttribute('aria-pressed', String(presets[i][0] === val)));
    if (f.type === 'size') {
      sample.textContent = '把日常写成故事 · ' + Math.round(Number(range.value) * 16) + ' px';
      sample.style.fontSize = range.value + 'rem';
    }
    if (source !== 'init') change(val);
  }
  wrap.classList.add(f.type);
  wrap.append(swatches, range, amount);
  if (f.type === 'size') wrap.append(sample);
  update(value, 'init');
  return wrap;
}

function glyph(key) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '/icons.svg#' + (key || 'link'));
  svg.append(use);
  return svg;
}
function chooseIcon(icons, control) {
  const dialog = $('#icons');
  $('#glyphs').replaceChildren(
    ...icons.map((key) => {
      const b = make('button');
      b.append(glyph(key), make('span', key));
      b.setAttribute('aria-pressed', String(key === control.value));
      b.onclick = () => {
        control.value = key;
        control.dispatchEvent(new Event('input'));
        dialog.close();
      };
      return b;
    }),
  );
  $('#close-icons').onclick = () => dialog.close();
  dialog.showModal();
  $('#glyphs').scrollTop = 0;
}

function linksControl(f, items, icons, changed) {
  const root = make('div', null, 'links');
  root.id = f.id;
  let dragging;
  function list(array, type) {
    const group = make('div', null, 'link-group');
    const rows = make('div', null, 'link-rows');
    const social = type === 'social';
    const journey = type === 'journey';
    const subtitle = (item) => journey ? item.period || '待填写时间' : item.children ? '分组' : item.href || '待填写地址';
    const titleKey = journey ? 'title' : social ? 'name' : 'label';
    const label = journey ? '经历' : social ? '社交链接' : type === 'child' ? '子菜单' : '菜单';
    const refs = new Map();
    const preview = journey ? journeyPreview(array, group, refs) : null;
    function move(item, target, focus) {
      const from = array.indexOf(item);
      if (target < 0 || target >= array.length || from === target) return;
      const before = new Map([...rows.children].map((row) => [row, row.getBoundingClientRect().top]));
      array.splice(from, 1);
      array.splice(target, 0, item);
      rows.insertBefore(refs.get(item), rows.children[target + (from < target ? 1 : 0)] || null);
      sync();
      for (const row of rows.children) {
        const dy = before.get(row) - row.getBoundingClientRect().top;
        if (dy) tween(row, [{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }]);
      }
      if (focus) refs.get(item).querySelector('summary').focus({ preventScroll: true });
    }
    function sync() {
      array.forEach((item, i) => {
        const row = refs.get(item);
        row.querySelector('.up').disabled = i === 0;
        row.querySelector('.down').disabled = i === array.length - 1;
        row.querySelector('.item-name').textContent = item[titleKey] || '新' + label;
        row.querySelector('.item-note').textContent = subtitle(item);
        row.classList.toggle('muted', item.enable === false);
      });
      preview?.();
      changed();
    }
    function append(item) {
      const row = make('details', null, 'link-item');
      refs.set(item, row);
      const summary = make('summary');
      const handle = make('span', '⠿', 'handle');
      handle.title = '拖动排序';
      handle.draggable = true;
      handle.onclick = (e) => e.preventDefault();
      handle.ondragstart = (event) => {
        dragging = { array, item };
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', item[titleKey]);
      };
      handle.ondragend = () => {
        dragging = null;
        for (const el of root.querySelectorAll('.over')) el.classList.remove('over');
      };
      row.ondragover = (e) => {
        if (dragging?.array !== array || dragging.item === item) return;
        e.preventDefault();
        e.stopPropagation();
        row.classList.add('over');
      };
      row.ondragleave = (e) => {
        if (!row.contains(e.relatedTarget)) row.classList.remove('over');
      };
      row.ondrop = (e) => {
        if (dragging?.array !== array) return;
        e.preventDefault();
        e.stopPropagation();
        row.classList.remove('over');
        move(dragging.item, array.indexOf(item));
      };
      const name = make('span', item[titleKey] || '新' + label, 'item-name');
      const note = make('span', subtitle(item), 'item-note');
      const caption = make('span', null, 'item-caption');
      caption.append(name, note);
      const symbol = make('span', null, 'symbol');
      symbol.append(glyph(item.icon || (journey ? 'calendar' : undefined)));
      summary.append(handle, symbol, caption);
      for (const [cls, text, step] of [
        ['up', '↑', -1],
        ['down', '↓', 1],
      ]) {
        const b = make('button', text, cls);
        b.title = step < 0 ? '上移' : '下移';
        b.setAttribute('aria-label', b.title + name.textContent);
        b.disabled = array.indexOf(item) === (step < 0 ? 0 : array.length - 1);
        b.onclick = (e) => {
          e.preventDefault();
          move(item, array.indexOf(item) + step, true);
        };
        summary.append(b);
      }
      summary.append(make('span', '⌄', 'chev'));
      const body = make('div', null, 'link-form');
      function edit(key, text, kind = 'text') {
        const field = make('label', null, 'link-' + kind);
        const control = make(kind === 'icon' || kind === 'track' ? 'select' : 'input');
        if (kind === 'track') {
          control.add(new Option('主轴', ''));
          control.add(new Option('主轴上方', 'above'));
          control.add(new Option('主轴下方', 'below'));
        }
        if (kind === 'icon') {
          if (type !== 'menu') control.add(new Option('默认图标', ''));
          for (const icon of icons) control.add(new Option(icon, icon));
        }
        if (kind === 'switch') {
          control.type = 'checkbox';
          control.checked = key === 'enable' ? item.enable !== false : !!item.rail;
        } else {
          control.value = item[key] || '';
          if (key === 'href') control.placeholder = '/about/ 或 https://…';
        }
        control.oninput = () => {
          if (kind === 'switch') item[key] = control.checked;
          else if ((kind === 'icon' || kind === 'track') && !control.value) delete item[key];
          else item[key] = control.value;
          if (kind === 'icon') symbol.replaceChildren(glyph(item.icon || (journey ? 'calendar' : undefined)));
          if (key === titleKey) {
            for (const b of summary.querySelectorAll('button')) b.setAttribute('aria-label', b.title + item[key]);
          }
          sync();
        };
        field.append(make('span', text), control);
        if (kind === 'icon') {
          const block = make('div', null, 'icon-field');
          const choose = make('button', '选图标');
          choose.onclick = () => chooseIcon(icons, control);
          block.append(field, choose);
          body.append(block);
        } else body.append(field);
      }
      edit(titleKey, journey ? '标题' : '名称');
      if (journey) {
        edit('track', '时间轴位置', 'track');
        body.append(journeyDates(item, sync), journeyColor(item, sync));
      }
      edit('icon', '图标', 'icon');
      if (journey) edit('detail', '说明（可选）');
      if (!item.children || item.href !== undefined) edit('href', journey ? '链接（可选）' : '链接', 'url');
      if (type === 'menu') edit('enable', '显示此项', 'switch');
      if (social) edit('rail', '也在导航栏显示', 'switch');
      if (item.children) body.append(list(item.children, 'child'));
      const remove = make('button', '移除' + (item.children ? '整个分组' : label), 'remove');
      remove.onclick = () => {
        if (item.children?.length && !confirm('移除分组和其中的所有子菜单？')) return;
        array.splice(array.indexOf(item), 1);
        row.remove();
        refs.delete(item);
        sync();
      };
      body.append(remove);
      row.classList.toggle('muted', item.enable === false);
      row.append(summary, body);
      row.ontoggle = () => {
        if (row.open) lift(body);
      };
      rows.append(row);
      return row;
    }
    array.forEach(append);
    const actions = make('div', null, 'add-links');
    function add(text, create) {
      const b = make('button', '＋ ' + text);
      b.setAttribute('aria-label', text);
      b.onclick = () => {
        const item = create();
        array.push(item);
        const row = append(item);
        sync();
        row.open = true;
        row.querySelector('input').focus();
      };
      actions.append(b);
    }
    add('添加' + label, () => journey ? { title: '', period: '' } : { [titleKey]: '', href: '', icon: 'link' });
    if (type === 'menu') add('添加分组', () => ({ label: '', icon: 'layers', children: [] }));
    if (journey) {
      const example = make('button', '填入时间轴示例', 'journey-example');
      example.type = 'button';
      example.onclick = () => {
        if (array.length) return;
        const year = new Date().getFullYear();
        const samples = [
          { title: '学习', period: (year - 5) + ' – ' + (year - 2) },
          { title: '工作', period: (year - 2) + ' – 至今' },
          { title: '写博客', period: (year - 1) + '.03 – 至今', track: 'above', icon: 'book' },
        ];
        array.push(...samples);
        samples.forEach(append);
        sync();
      };
      actions.append(example);
      preview();
    }
    group.append(rows, actions);
    return group;
  }
  root.append(list(items, f.type));
  return root;
}

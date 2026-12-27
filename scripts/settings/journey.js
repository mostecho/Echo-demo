/* global make, careerTools */
/* exported journeyDates, journeyPreview, journeyColor */
'use strict';

// Keep storing the single period string used by existing blogs. Opening a row
// must never normalize the author's spelling or discard a free-form journal date.
function journeyDates(item, sync) {
  const wrap = make('div', null, 'journey-dates');
  function field(label, type) {
    const row = make('label');
    const input = make(type ? 'input' : 'select');
    if (type) input.type = type;
    row.append(make('span', label), input);
    wrap.append(row);
    return input;
  }
  const mode = field('时间类型');
  for (const [value, name] of [['ongoing', '持续至今'], ['range', '起止月份'], ['point', '单个时间点'], ['note', '自由填写']]) {
    mode.add(new Option(name, value));
  }
  const start = field('开始月份', 'month');
  const end = field('结束月份', 'month');
  const note = field('手记时间', 'text');
  note.placeholder = '例如 去年夏天';
  const { start: from, end: to, to: until } = careerTools.parsePeriod(item.period);
  const month = n => Math.floor(n / 12) + '-' + String(n % 12 + 1).padStart(2, '0');
  for (const input of [start, end]) input.placeholder = '2025-09';
  if (!item.period) mode.value = 'ongoing';
  else if (!Number.isFinite(from + to)) mode.value = 'note';
  else {
    mode.value = !until ? 'point' : /^\d/.test(until) ? 'range' : 'ongoing';
    start.value = month(from);
    if (mode.value === 'range') end.value = month(to);
  }
  note.value = item.period;
  function update(save) {
    const type = mode.value;
    start.parentElement.hidden = type === 'note';
    end.parentElement.hidden = type !== 'range';
    note.parentElement.hidden = type !== 'note';
    if (!save) return;
    if (type === 'note') item.period = note.value;
    else {
      const a = start.value.replace('-', '.');
      const b = end.value.replace('-', '.');
      if (!a || (type === 'range' && !b)) item.period = '';
      else item.period = type === 'point' ? a : a + ' – ' + (type === 'ongoing' ? '至今' : b);
    }
    sync();
  }
  wrap.addEventListener('input', () => update(true));
  update(false);
  return wrap;
}

function journeyColor(item, sync) {
  const group = make('div', null, 'journey-color');
  const label = make('label');
  const picker = make('input');
  picker.type = 'color';
  picker.value = item.color || '#287bfa';
  const reset = make('button', '自动配色');
  reset.type = 'button';
  reset.disabled = !item.color;
  picker.oninput = () => {
    item.color = picker.value;
    reset.disabled = false;
    sync();
  };
  reset.onclick = () => {
    delete item.color;
    reset.disabled = true;
    sync();
  };
  label.append(make('span', '经历颜色'), picker);
  group.append(label, reset);
  return group;
}

function journeyPreview(items, group, refs) {
  const box = make('div', null, 'journey-preview');
  const hint = make('p');
  hint.setAttribute('role', 'status');
  const canvas = make('div', null, 'journey-canvas');
  box.append(hint, canvas);
  group.append(box);
  return () => {
    canvas.replaceChildren();
    if (!items.length) {
      hint.textContent = '暂未展示经历。可以添加一段经历，或先填入示例再修改。';
      return;
    }
    const entries = items.map((item, index) => ({ ...item, index }));
    const chart = careerTools.careerLayout(entries, new Date(), reason => {
      hint.textContent = '将显示列表。' + reason;
    });
    if (!chart) return;
    hint.textContent = '时间轴预览';
    for (const lane of [chart.above, chart.phases, chart.below]) {
      if (!lane.length) continue;
      const line = make('div', null, 'journey-lane');
      for (const entry of lane) {
        const bar = make('span');
        bar.title = entry.title + ' · ' + entry.period;
        bar.style.left = 'min(' + entry.x + '%, 100% - 9px)';
        bar.style.width = entry.width + '%';
        bar.style.backgroundColor = entry.color;
        line.append(bar);
      }
      canvas.append(line);
    }
    const legend = make('div', null, 'journey-legend');
    for (const entry of [...chart.phases, ...chart.above, ...chart.below]) {
      const item = items[entry.index];
      if (!item.color) refs.get(item).querySelector('input[type=color]').value = entry.color;
      const label = make('button', entry.title || '新经历');
      label.type = 'button';
      label.title = '编辑经历 · ' + entry.period;
      label.style.setProperty('--dot', entry.color);
      label.onclick = () => {
        const row = refs.get(item);
        row.open = true;
        row.querySelector('.link-text input').focus({ preventScroll: true });
        row.scrollIntoView({ block: 'center' });
      };
      legend.append(label);
    }
    canvas.append(legend);
  };
}

/* global $, blockedBy, changed, fieldIndex, make, render, saving, section:writable, state, tween, undoing:writable, values */
/* exported section, undoing, review, showAudit, showIssues, goToField */
'use strict';
function describe(f, v) {
  if (f.type === 'hue' && v != null) return v + '°';
  if (f.type === 'size' && v != null) return v + ' rem · 约 ' + Math.round(v * 16) + ' px';
  if (f.type === 'journey') {
    return v.map((item) => [item.period, { above: '主轴上方', below: '主轴下方' }[item.track] || '主轴', item.title, item.color, item.detail, item.icon, item.href].filter(Boolean).join(' · ')).join('\n') || '（空）';
  }
  if (['menu', 'social'].includes(f.type)) {
    const name = (item) =>
      (item.label || item.name || '未命名') +
      (item.icon ? ' · ' + item.icon : '') +
      (item.enable === false ? '（隐藏）' : '') +
      (item.rail ? '（导航栏）' : '') +
      (item.href ? ' → ' + item.href : '') +
      (item.children ? '\n  ' + item.children.map(name).join('\n  ') : '');
    return v.map(name).join('\n') || '（空）';
  }
  if (f.choices && Object.hasOwn(f.choices, v)) return f.choices[v];
  if (typeof v === 'boolean') return v ? '开启' : '关闭';
  if (Array.isArray(v)) return v.join('、') || '（空）';
  return String(v ?? '') || '（空）';
}

function goToField(id) {
  const field = fieldIndex.get(id);
  if (!field) return;
  $('#review-dialog').close();
  section = field.section;
  $('#filter').value = '';
  render();
  const control = document.getElementById(id);
  const row = document.querySelector('.row[data-id="' + CSS.escape(id) + '"]');
  if (!row) return;
  const target = row.querySelector('summary') ?? control ?? row;
  if (target === row) row.tabIndex = -1;
  target.focus({ preventScroll: true });
  row.scrollIntoView({ block: 'start' });
  tween(row, [{ backgroundColor: 'var(--wash)' }, { backgroundColor: 'transparent' }], 900);
}

function showIssues(container, issues, title) {
  const links = issues.map(({ id, label, reason }) => {
    const button = make('button', null, 'issue');
    button.append(make('strong', label), make('span', reason), make('span', '去修改 →'));
    button.onclick = () => goToField(id);
    return button;
  });
  container.replaceChildren(make('strong', title), ...links);
}

function showAudit({ fields, issues }) {
  const checked = fields.filter((f) => f.value !== undefined).length;
  const skipped = fields.length - checked;
  const audit = $('#audit');
  audit.hidden = false;
  audit.classList.toggle('attention', issues.length > 0);
  const status = issues.length ? issues.length + ' 项提醒' : '未发现异常';
  const stats = '已检查 ' + checked + ' 项' + (skipped ? ' · 跳过只读 ' + skipped + ' 项' : '');
  audit.replaceChildren(make('strong', '本地文件检查'), make('span', status), make('small', stats));
  $('#problems').hidden = !issues.length;
  if (issues.length) showIssues($('#problems'), issues, '本地文件中有 ' + issues.length + ' 项需要核对');
}

function review(undo) {
  undoing = undo;
  const changes = changed();
  $('#review-title').textContent = undo ? '撤销上次保存？' : '确认 ' + changes.length + ' 项修改';
  $('#explain').textContent = undo
    ? '恢复到上次保存前的文件内容。'
    : '只修改下列字段。服务关闭前可以撤销最近一次保存。';
  $('#confirm').textContent = undo ? '确认撤销' : '确认保存';
  $('#error').textContent = '';
  const dialog = $('#review-dialog');
  dialog.classList.toggle('compare', !undo);
  $('#diff').replaceChildren(...changes.map(diffRow));
  if (!dialog.open) {
    dialog.showModal();
    $('#diff').scrollTop = 0;
  }
}

function diffRow(f) {
  const block = make('div');
  const header = make('div', null, 'diff-title');
  const edit = make('button', f.label + ' ↗');
  edit.title = '返回修改';
  edit.onclick = () => goToField(f.id);
  const revert = make('button', '撤回此项');
  revert.setAttribute('aria-label', '撤回' + f.label);
  revert.onclick = () => {
    if (saving) return;
    values[f.id] = structuredClone(f.value);
    render();
    if (changed().length) {
      review(false);
      $('#cancel').focus({ preventScroll: true });
    } else $('#review-dialog').close();
  };
  header.append(edit, make('small', f.file), revert);
  const pair = make('div', null, 'comparison');
  for (const [tag, label, value] of [
    ['del', '原值', f.value],
    ['ins', '修改后', values[f.id]],
  ]) {
    const cell = make(tag);
    const caption = make('small', label);
    if (f.type === 'hue' && value != null) {
      const dot = make('i');
      dot.style.backgroundColor = 'oklch(67% .17 ' + value + ')';
      caption.prepend(dot);
    }
    cell.append(caption, document.createTextNode(describe(f, value)));
    pair.append(cell);
  }
  block.append(header, pair);
  const blocker = blockedBy(f);
  if (blocker) block.append(make('p', '将保存此值，暂不生效。请检查「' + blocker.label + '」。', 'hint warn'));
  const affected = state.fields.filter(
    (item) => item.requires?.includes(f.id) && blockedBy(item)?.id === f.id && !blockedBy(item, true),
  );
  if (affected.length)
    block.append(
      make('p', '暂不生效的设置（保留原值） · ' + affected.map((item) => item.label).join('、'), 'hint'),
    );
  if (f.card === '页面开关' && values[f.id] === false)
    block.append(make('p', f.hint + ' 请检查正文里的手写链接。', 'hint'));
  return block;
}

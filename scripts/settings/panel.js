/* global lift, review, row, showAudit, showIssues, tween, updateRelation */
'use strict';
const $ = (selector) => document.querySelector(selector);
const make = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const sectionIcons = {
  站点与作者: 'M20 21a8 8 0 0 0-16 0 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  外观与配色: 'M12 3a9 9 0 1 0 0 18q4 0 2-4t3-4q5 1 4-4-2-6-9-6 M7 12v.1M10 8v.1M15 8v.1',
  导航与社交: 'M3 4h6v5H3zM15 15h6v5h-6zM3 15h6v5H3zM6 9v6m0-3h12v3',
  公告与工具: 'M4 9h5l11-5v15L9 14H4zM9 14l2 6H7l-2-6',
  首页布局: 'M3 3h8v11H3z M15 3h6v5h-6z M15 12h6v9h-6z M3 18h8v3H3z',
  文章阅读: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  页面管理: 'M6 3h12v15H6z M9 7h6 M9 11h5 M3 7v14h12',
  搜索与收录: 'M16 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0 M15 15l6 6',
  '页脚与 404': 'M3 4h18v16H3z M3 14h18 M7 17h2',
};
const notes = {
  站点与作者: '设置站点身份、首页个人卡片和分享摘要。',
  外观与配色: '调整博客的默认配色、字号和读者可用的选项。',
  导航与社交: '组织导航层级，管理首页和侧栏中的社交入口。',
  公告与工具: '发布提示信息，选择页面右下角的快捷工具。',
  首页布局: '管理首页分页、分类筛选和卡片。独立页面请到「页面管理」。',
  页面管理: '先选开放哪些页面，再调整各页的内容和布局。',
  文章阅读: '控制文章头图、侧栏推荐和阅读工具。',
  搜索与收录: '设置站内搜索、RSS 和搜索引擎。分类与标签目录见「页面管理」。',
  '页脚与 404': '自定义页脚和访客找不到页面时的提示。',
};
const panelMode = $('#mode');
function setNight(enabled) {
  document.documentElement.classList.toggle('night', enabled);
  panelMode.setAttribute('aria-pressed', String(enabled));
  panelMode
    .querySelector('path')
    .setAttribute(
      'd',
      enabled
        ? 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1 1m14 14 1 1M4 20l1-1M19 5l1-1'
        : 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
    );
}
try {
  setNight(localStorage.getItem('echo-panel-mode') === 'night');
} catch {}
panelMode.onclick = () => {
  const enabled = !document.documentElement.classList.contains('night');
  setNight(enabled);
  tween(panelMode.querySelector('svg'), [{ transform: 'rotate(-65deg) scale(.6)' }, { transform: 'none' }], 400);
  try {
    localStorage.setItem('echo-panel-mode', enabled ? 'night' : 'day');
  } catch {}
};
function updatePreview() {
  const hue = values['themeConfig.accentHue'] ?? 32;
  document.documentElement.style.setProperty('--hue', hue);
  $('#degree').textContent = hue + '°';
  const dark =
    values['themeConfig.defaultTheme'] === 'dark' ||
    (values['themeConfig.defaultTheme'] === 'system' && matchMedia('(prefers-color-scheme:dark)').matches);
  $('.profile').classList.toggle('dusk', dark);
  $('#color-name').textContent = dark ? '深色主题' : '浅色主题';
  const banner = $('#summary');
  banner.hidden = section !== '公告与工具' || !values['announcementConfig.enable'] || !!$('#filter').value;
  banner.textContent =
    (values['announcementConfig.text'] || '公告内容') +
    (values['announcementConfig.link'] ? '　' + values['announcementConfig.linkText'] : '');
}
let fieldIndex;
let state,
  values,
  section,
  undoing = false,
  saving = false;
const changed = () => state.fields.filter((f) => JSON.stringify(f.value) !== JSON.stringify(values[f.id]));
const notice = (message) => {
  $('#notice').textContent = message;
};

async function api(body) {
  const response = await fetch('/settings', {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Echo-Session': $('meta[name="echo-session"]').content,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { issues: data.issues });
  return data;
}

const thumbnail = (index) =>
  '/thumb/' + $('meta[name="echo-session"]').content + '/' + encodeURIComponent(state.images[index]);
function refresh() {
  const changes = changed();
  updatePreview();
  for (const b of document.querySelectorAll('nav button')) {
    b.classList.toggle(
      'modified',
      changes.some((f) => f.section === b.textContent),
    );
  }
  $('#count').textContent = changes.length ? changes.length + ' 项未保存' : '与文件一致';
  $('#reset').disabled = $('#review').disabled = !changes.length;
  $('#undo').hidden = !state.canUndo || changes.length > 0;
  $('#reset').hidden = !$('#undo').hidden;
  const dirty = new Set(changes.map((f) => f.id));
  for (const el of document.querySelectorAll('.row')) {
    const field = fieldIndex.get(el.dataset.id);
    el.classList.toggle('dirty', dirty.has(field.id));
    updateRelation(el, field);
  }
  const name = values['authorConfig.name'] || '作者';
  $('#letter').textContent = Array.from(name)[0];
  const imageIndex = state.images.indexOf(values['authorConfig.avatar']);
  const portrait = $('#portrait');
  portrait.hidden = imageIndex < 0;
  $('#letter').hidden = !portrait.hidden;
  if (imageIndex >= 0 && portrait.getAttribute('src') !== thumbnail(imageIndex)) {
    portrait.onerror = () => {
      portrait.hidden = true;
      $('#letter').hidden = false;
    };
    portrait.src = thumbnail(imageIndex);
  }
  $('#name').textContent = name;
  $('#subtitle').textContent = values['siteConfig.subtitle'] || '';
  $('#bio').textContent = values['authorConfig.bio'] || '';
  const tags = values['authorConfig.techStack'] || [];
  const key = JSON.stringify(tags);
  if ($('#tags').dataset.key !== key) {
    $('#tags').dataset.key = key;
    $('#tags').replaceChildren(...tags.map((v) => make('span', v)));
  }
  const tips = [];
  if (values['homeConfig.tiles.profile'] === false) tips.push('首页已关闭个人卡片，作者资料仍可在其他页面使用。');
  if (section === '页面管理') {
    tips.push('关闭页面会隐藏对应入口，请另行检查正文里的手写链接。');
  }
  if (values['searchConfig.enable'] && values['searchConfig.initialLimit'] > values['searchConfig.limit'])
    tips.push('初始推荐条数将按搜索结果上限显示。');

  tips.push('改动只在确认后写入本地文件。保存后运行 npm run verify 检查博客。');
  $('#tips').replaceChildren(...tips.map((t) => make('p', t)));
}

function render() {
  const term = $('#filter').value.trim().toLowerCase();
  const words = term.split(/\s+/);
  const visible = state.fields.filter((f) => {
    if (!term) return f.section === section;
    const haystack = [f.section, f.card, f.label, f.id, f.hint, f.file].join(' ').toLowerCase();
    return words.every(word => haystack.includes(word));
  });
  $('h1').textContent = term ? '搜索结果' : section;
  $('#total').textContent = visible.length + ' 项设置';
  $('#subtitle-section').textContent = term ? '可用空格组合关键词，例如「关于 经历」。' : notes[section];
  const active = $('nav [aria-current=true]');
  const mark = $('.nav-mark');
  const before = active ? mark.getBoundingClientRect() : null;
  for (const b of document.querySelectorAll('nav button'))
    b.setAttribute('aria-current', String(!term && b.textContent === section));
  const next = $('nav [aria-current=true]');
  if (next) {
    next.prepend(mark);
    if (before && active !== next) {
      const after = mark.getBoundingClientRect();
      mark.getAnimations().forEach((a) => a.cancel());
      tween(
        mark,
        [
          {
            transform: 'translate(' + (before.left - after.left) + 'px,' + (before.top - after.top) + 'px)',
          },
          { transform: 'none' },
        ],
        390,
      );
    }
  } else $('nav').append(mark);
  $('#rows').replaceChildren();
  if (!visible.length) $('#rows').append(make('p', '没有匹配的设置，试试「头像」「侧栏」或更少的关键词。'));
  const cards = new Map();
  for (const f of visible) {
    const key = f.section + '/' + f.card;
    if (!cards.has(key)) {
      const card = make('section', null, 'card');
      const heading = make('h3', term ? f.section + ' · ' + f.card : f.card);
      const source = make('small', f.card === '页面开关' ? 'src/data/' : f.file);
      source.title = f.card === '页面开关' ? '各页面的 enable 字段' : f.block;
      heading.append(source);
      card.append(heading);
      cards.set(key, card);
      $('#rows').append(card);
    }
    cards.get(key).append(row(f));
  }
  refresh();
  if (!term) {
    lift($('.heading'));
    [...cards.values()].forEach((card, i) => lift(card, Math.min(i, 3) * 50 + 30));
  }
}

function init(data) {
  state = data;
  fieldIndex = new Map(state.fields.map((f) => [f.id, f]));
  values = Object.fromEntries(state.fields.map((f) => [f.id, structuredClone(f.value)]));
  const sections = [...new Set(state.fields.map((f) => f.section))];
  section ??= sections[0];
  $('nav').replaceChildren(
    make('span', null, 'nav-mark'),
    ...sections.map((name) => {
      const b = make('button', name);
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      for (const [k, v] of Object.entries({
        width: 19,
        height: 19,
        viewBox: '0 0 24 24',
        'aria-hidden': 'true',
      }))
        svg.setAttribute(k, v);
      const path = document.createElementNS(svg.namespaceURI, 'path');
      path.setAttribute('d', sectionIcons[name] ?? sectionIcons['首页布局']);
      svg.append(path);
      b.prepend(svg);
      b.onclick = () => {
        section = name;
        $('#filter').value = '';
        notice('');
        render();
        window.scrollTo(0, 0);
        b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      };
      return b;
    }),
  );
  showAudit(data);
  render();
}

$('#close-images').onclick = () => $('#images').close();
$('#filter').oninput = () => {
  if (state) {
    render();
    window.scrollTo(0, 0);
  }
};
$('#reset').onclick = () => {
  if (confirm('放弃所有尚未保存的修改？')) {
    init(state);
    notice('');
  }
};
$('#review').onclick = () => review(false);
$('#undo').onclick = () => review(true);
$('#cancel').onclick = () => $('#review-dialog').close();
$('#review-dialog').oncancel = (e) => {
  if (saving) e.preventDefault();
};
$('#confirm').onclick = async () => {
  saving = $('#confirm').disabled = $('#cancel').disabled = true;
  $('#error').replaceChildren();
  $('#diff').inert = true;
  try {
    const data = await api({
      revision: state.revision,
      restore: undoing,
      changes: Object.fromEntries(changed().map((f) => [f.id, values[f.id]])),
    });
    init(data);
    $('#review-dialog').close();
    notice(undoing ? '已恢复上一次保存前的配置。' : '已保存到本地。可运行 npm run verify 检查构建。');
    window.scrollTo(0, 0);
  } catch (e) {
    if (e.issues?.length) showIssues($('#error'), e.issues, '未保存，请核对以下设置');
    else $('#error').textContent = e.message;
    $('#error').scrollIntoView({ block: 'nearest' });
  } finally {
    $('#diff').inert = false;
    saving = $('#confirm').disabled = $('#cancel').disabled = false;
  }
};
window.addEventListener('beforeunload', (e) => {
  if (state && changed().length) {
    e.preventDefault();
  }
});
window.addEventListener('keydown', (e) => {
  if ($('dialog[open]') || !state || e.isComposing) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    if (!$('#review').disabled) review(false);
  } else if (e.key === 'Escape' && e.target === $('#filter') && e.target.value) {
    e.preventDefault();
    e.target.value = '';
    render();
    window.scrollTo(0, 0);
  } else if (
    !e.altKey && (
      ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') ||
      (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.target.matches('input,textarea,select'))
    )
  ) {
    e.preventDefault();
    $('#filter').focus();
    $('#filter').select();
  }
});
let careerTools;
Promise.all([api(), import('/career-layout.mjs')])
  .then(([data, tools]) => {
    careerTools = tools;
    init(data);
    notice('');
  })
  .catch((e) => notice('无法读取设置。' + e.message));

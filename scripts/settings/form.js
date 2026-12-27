/* global $, api, fieldIndex, goToField, linksControl, make, notice, palette, refresh, state, thumbnail, values */
/* exported row, updateRelation */
'use strict';
// Field renderers. Editing a dependent setting never changes its parent.
function pickImage(input) {
  const dialog = $('#images');
  const query = $('#query');
  query.value = '';
  function show() {
    const term = query.value.trim().toLowerCase();
    const pictures = [];
    state.images.forEach((url, index) => {
      const path = decodeURIComponent(url);
      if (!path.toLowerCase().includes(term)) return;
      if (
        !term &&
        /-(lg|md)\.webp$/.test(url) &&
        state.images.includes(url.replace(/-(lg|md)\.webp$/, '-sm.webp'))
      )
        return;
      const b = make('button');
      b.title = path;
      b.setAttribute('aria-label', path);
      b.setAttribute('aria-pressed', String(url === input.value));
      const img = make('img');
      img.loading = 'lazy';
      img.alt = '';
      img.src = thumbnail(index);
      b.append(img, make('span', path.split('/').at(-1)));
      b.onclick = () => {
        input.value = url;
        input.dispatchEvent(new Event('input'));
        dialog.close();
        input.focus();
      };
      pictures.push(b);
    });
    const empty = term ? '没有匹配的图片' : '将图片放入 public/，然后刷新列表。';
    $('#pictures').replaceChildren(...(pictures.length ? pictures : [make('p', empty)]));
  }
  const reload = $('#refresh-images');
  const controller = new AbortController();
  dialog.onclose = () => controller.abort();
  reload.onclick = async () => {
    reload.disabled = true;
    try {
      const data = await api(undefined, '/images');
      if (controller.signal.aborted) return;
      state.images = data.images;
      show();
      refresh();
    } catch (error) {
      if (!controller.signal.aborted) $('#pictures').replaceChildren(make('p', error.message));
    } finally {
      if (!controller.signal.aborted) reload.disabled = false;
    }
  };
  query.oninput = show;
  show();
  dialog.showModal();
  query.focus();
  reload.onclick();
}

function postPicker(f) {
  const box = make('div', null, 'picker');
  const select = make('select');
  select.id = f.id;
  const list = make('div');
  box.append(list, select);
  const draw = () => {
    list.replaceChildren();
    for (const id of values[f.id]) {
      const item = make('div', null, 'pick');
      const title = state.posts.find((p) => p.id === id)?.title || '已不可用 · ' + id;
      const remove = make('button', '移除');
      remove.setAttribute('aria-label', '移除 ' + title);
      remove.onclick = () => {
        values[f.id] = values[f.id].filter((v) => v !== id);
        draw();
        notice('');
        refresh();
        select.focus();
      };
      item.append(make('span', title), remove);
      list.append(item);
    }
    select.replaceChildren(new Option('选择文章…', ''));
    for (const p of state.posts)
      if (!values[f.id].includes(p.id)) select.add(new Option(p.title + ' · ' + p.id, p.id));
  };
  select.onchange = () => {
    if (select.value) values[f.id].push(select.value);
    draw();
    notice('');
    refresh();
  };
  draw();
  return box;
}

function row(f) {
  const el = make('div', null, 'row' + (['switch', 'number'].includes(f.type) ? '' : ' wide'));
  el.dataset.id = f.id;
  const copy = make('div', null, 'copy');
  const label = make('label', f.label, 'label');
  label.htmlFor = f.id;
  label.title = f.id;
  copy.append(label);
  if (f.requires?.length) {
    const status = make('button', null, 'relation');
    status.hidden = true;
    status.onclick = () => goToField(status.dataset.parent);
    copy.append(status);
  }
  if (f.hint) copy.append(make('p', f.hint, 'hint'));
  if (f.id === 'siteConfig.title' && state.titleOverride)
    copy.append(make('p', 'PUBLIC_BLOG_TITLE 正在覆盖此项，这里只改备用名称。', 'hint warn'));
  el.append(copy);
  if (f.id === 'themeConfig.defaultTheme' && state.themeOverride)
    copy.append(make('p', '环境变量 PUBLIC_BLOG_THEME 优先，这里只改默认值。', 'hint warn'));
  const change = (value) => {
    values[f.id] = value;
    notice('');
    refresh();
  };
  if (f.value === undefined) {
    label.removeAttribute('for');
    copy.append(make('p', '找不到可直接编辑的值，请手动检查 ' + f.id, 'hint warn'));
  } else if (['menu', 'social', 'journey'].includes(f.type)) {
    el.classList.add('stack');
    el.append(linksControl(f, values[f.id], state.icons, () => change(values[f.id])));
  } else if (f.type === 'hue' || f.type === 'size') {
    el.classList.add('stack');
    el.append(palette(f, values[f.id], change));
  } else if (f.type === 'posts') el.append(postPicker(f));
  else if (f.type === 'choice') {
    const select = make('select');
    select.id = f.id;
    for (const [key, label] of Object.entries(f.choices)) select.add(new Option(label, key));
    if (!Object.hasOwn(f.choices, values[f.id])) {
      const invalid = new Option('请选择有效选项', '');
      invalid.disabled = true;
      select.add(invalid);
    }
    select.value = values[f.id];
    select.onchange = () => change(select.value);
    el.append(select);
  } else {
    const input = make(['long', 'list'].includes(f.type) ? 'textarea' : 'input');
    input.id = f.id;
    if (f.type === 'switch') {
      input.type = 'checkbox';
      input.setAttribute('role', 'switch');
      input.checked = values[f.id];
    } else {
      if (f.type === 'date' || f.type === 'number') {
        input.type = f.type;
        input.required = true;
      }
      if (f.type === 'number') {
        input.min = f.min;
        if (f.max != null) input.max = f.max;
      }
      if (f.type === 'required' || f.key === 'favicon') input.required = true;
      if (f.type === 'list') input.rows = 3;
      input.value = f.type === 'list' ? values[f.id].join('\n') : (values[f.id] ?? '');
    }
    input.oninput = () => {
      values[f.id] =
        f.type === 'switch'
          ? input.checked
          : f.type === 'number'
            ? input.value
              ? input.valueAsNumber
              : null
            : f.type === 'list'
              ? input.value
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean)
              : input.value;
      notice('');
      refresh();
    };
    if (f.type === 'image') {
      const picker = make('div', null, 'picker');
      const browse = make('button', '选择本地图片');
      browse.onclick = () => pickImage(input);
      picker.append(input, browse);
      el.append(picker);
    } else el.append(input);
  }
  return el;
}

// Check explicit literals only. Missing and computed settings are unknown.
function blockedBy(field, saved = false) {
  const parent = field.requires?.find((id) => {
    const value = saved ? fieldIndex.get(id)?.value : values[id];
    return value === false || value === 0 || value === '';
  });
  return fieldIndex.get(parent);
}

function updateRelation(row, field) {
  if (!field.requires?.length) return;
  const button = row.querySelector('.relation');
  const parent = blockedBy(field);
  button.hidden = !parent;
  if (!parent || button.dataset.parent === parent.id) return;
  button.dataset.parent = parent.id;
  button.textContent = '暂不生效 · ' + parent.label + ' ↗';
  button.title = '可提前设置。点击前往「' + parent.section + '」查看生效条件。';
}

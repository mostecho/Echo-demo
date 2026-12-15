const labels = {
  note: '提示', tip: '建议', info: '信息', warning: '注意', danger: '警告',
};
const repoHosts = {
  github: 'github.com', gitlab: 'gitlab.com', gitee: 'gitee.com', gitea: 'gitea.com',
};
const blockClasses = {
  gallery: 'aw-gallery', 'gallery-group': 'aw-gallery-group', videos: 'aw-videos',
  timeline: 'aw-timeline', series: 'aw-series', friends: 'aw-friends', card: 'aw-card',
};
const interactiveFences = { mermaid: '流程图', chart: '图表', chartjs: '图表', abc: '乐谱', score: '乐谱' };
const chartKinds = new Set(['bar', 'line', 'pie', 'doughnut', 'radar', 'polarArea', 'scatter', 'bubble']);

const text = (value) => ({ type: 'text', value: String(value ?? '') });
const element = (name, properties, children = []) => ({
  type: 'articleWidget', data: { hName: name, hProperties: properties }, children,
});
const wrap = (node, name, properties, children = node.children) => {
  delete node.value;
  Object.assign(node, element(name, properties, children));
};
const titled = (title) => title ? [element('strong', { className: 'aw-title' }, [text(title)])] : [];
const error = (message) => element('span', { className: 'aw-error' }, [text(message)]);

function safeUrl(value, base, link = false) {
  if (typeof value !== 'string') return undefined;
  const url = value.trim();
  if (!url || /[\\\u0000-\u0020\u007f]/.test(url) || url.startsWith('//')) return undefined;
  if (link && /^(#|mailto:)/i.test(url)) return url;
  if (/^[\w+.-]+:/.test(url)) {
    try {
      const parsed = new URL(url);
      return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : undefined;
    } catch { return undefined; }
  }
  return url.startsWith('/') && url !== base && !url.startsWith(`${base}/`) ? base + url : url;
}

function repositoryLink(name, attributes) {
  const repo = attributes.repo?.trim() ?? '';
  if (!/^[\w.-]+(?:\/[\w.-]+)+$/.test(repo) || repo.split('/').some((part) => ['.', '..'].includes(part))) return;
  if (name === 'github' && repo.split('/').length !== 2) return;
  const host = attributes.host ? safeUrl(attributes.host, '') : `https://${repoHosts[name]}`;
  if (!host || !/^https?:\/\//i.test(host)) return;
  return { repo, href: `${host.replace(/\/$/, '')}/${repo}` };
}

export function embed(name, id) {
  if (name === 'youtube' && /^[\w-]{11}$/.test(id))
    return { href: `https://www.youtube.com/watch?v=${id}`, src: `https://www.youtube-nocookie.com/embed/${id}` };
  if (name !== 'youtube' && /^BV[a-zA-Z0-9]{10}$/.test(id))
    return { href: `https://www.bilibili.com/video/${id}/`, src: `https://player.bilibili.com/player.html?bvid=${id}&autoplay=0` };
}

function directiveLabel(node) {
  const first = node.children?.[0];
  if (node.type === 'containerDirective') {
    if (!first?.data?.directiveLabel) return '';
    node.children.shift();
    return plainText(first);
  }
  return plainText(node);
}

function plainText(node) {
  return node.value ?? node.children?.map(plainText).join('') ?? '';
}

function renderDirective(node, base, visit) {
  const name = node.name;
  const attrs = node.attributes ?? {};
  const label = directiveLabel(node);
  const children = node.children ?? [];
  const title = attrs.title || label;
  const isBlock = node.type === 'containerDirective';
  const isInline = node.type === 'textDirective';

  if (name === 'tabs' && isBlock) {
    const panels = children.filter((part) => part.type === 'containerDirective' && part.name === 'tab');
    if (!panels.length) {
      node.children.forEach(visit);
      wrap(node, 'div', { className: 'aw-tabs' });
      return;
    }
    node.children.forEach(visit);
    wrap(node, 'div', { className: 'aw-tabs', dataAwTabs: '', ariaLabel: title || '标签页' });
    return;
  }

  children.forEach(visit);

  if (name === 'tab' && isBlock) {
    const heading = title || '未命名标签';
    wrap(node, 'section', { className: 'aw-tab-panel', dataAwPanel: heading }, [...titled(heading), ...children]);
  } else if ((Object.hasOwn(labels, name) || name === 'subnote') && !isInline) {
    const tone = Object.hasOwn(labels, attrs.type) ? attrs.type : name === 'subnote' ? 'note' : name;
    wrap(node, 'aside', { className: 'aw-note', dataTone: tone }, [...titled(title || labels[tone]), ...(isBlock ? children : [])]);
  } else if (['fold', 'hideblock', 'hidetoggle', 'spoiler-block'].includes(name) && isBlock) {
    wrap(node, 'details', { className: 'aw-fold', open: Object.hasOwn(attrs, 'open') && attrs.open !== 'false' }, [
      element('summary', {}, [text(title || '查看内容')]), element('div', { className: 'aw-fold-body' }, children),
    ]);
  } else if (Object.hasOwn(blockClasses, name) && isBlock) {
    wrap(node, 'div', { className: blockClasses[name] }, [...titled(title), ...children]);
  } else if (name === 'timenode' && isBlock) {
    wrap(node, 'div', { className: 'aw-timenode' }, [...titled(title), ...children]);
  } else if (['btn', 'button', 'link', 'link-card'].includes(name) || (name === 'card' && !isBlock)) {
    const href = safeUrl(attrs.href || attrs.url, base, true);
    const card = ['link', 'link-card', 'card'].includes(name);
    wrap(node, card && !isInline ? 'div' : 'span', { className: card ? 'aw-link-card' : 'aw-cta' }, href ? [
      element('a', { href }, children.length ? children : [text(title || href)]),
      ...(attrs.desc ? [element('small', {}, [text(attrs.desc)])] : []),
    ] : [error(title || '链接地址无效')]);
  } else if (Object.hasOwn(repoHosts, name) || name === 'repo') {
    const provider = name === 'repo' ? attrs.provider || 'github' : name;
    const repo = Object.hasOwn(repoHosts, provider) ? repositoryLink(provider, attrs) : undefined;
    if (repo) wrap(node, isInline ? 'span' : 'div', { className: 'aw-link-card aw-repo' }, [
      element('small', { className: 'aw-repo-provider' }, [text(provider)]),
      element('a', { href: repo.href }, [text(title || repo.repo)]),
      ...(attrs.desc ? [element('small', {}, [text(attrs.desc)])] : []),
    ]);
    else wrap(node, 'span', {}, [error(title || '仓库地址无效')]);
  } else if (['img', 'inlineimg', 'inline_img', 'inline-img'].includes(name)) {
    const src = safeUrl(attrs.src, base);
    const image = src && element('img', {
      src, alt: attrs.alt ?? label, loading: 'lazy', decoding: 'async',
      ...(isInline ? { className: 'aw-inline-image', dataNoLightbox: '' } : {}),
    });
    if (image && !isInline) wrap(node, 'figure', { className: 'aw-image' }, [
      image, ...(attrs.caption ? [element('figcaption', {}, [text(attrs.caption)])] : []),
    ]);
    else wrap(node, 'span', {}, [image || error(label || '图片地址无效')]);
  } else if (['video', 'audio'].includes(name) && !isInline) {
    const src = safeUrl(attrs.src, base);
    wrap(node, 'figure', { className: 'aw-media' }, src ? [
      ...(title ? [element('figcaption', {}, [text(title)])] : []),
      element(name, {
        src, controls: true, preload: 'none',
        ...(name === 'video' ? { playsInline: true, poster: safeUrl(attrs.poster, base) } : {}),
        ariaLabel: title || (name === 'video' ? '视频' : '音频'),
      }),
      element('a', { href: src, className: 'aw-media-source' }, [text('打开媒体文件')]),
    ] : [error('媒体地址无效')]);
  } else if (['youtube', 'bilibili', 'bvideo'].includes(name) && !isInline) {
    const media = embed(name, attrs.id ?? '');
    const provider = name === 'youtube' ? 'YouTube' : '哔哩哔哩';
    wrap(node, 'figure', { className: 'aw-media aw-embed', dataAwEmbed: media?.src }, media ? [
      element('figcaption', {}, [text(title || provider)]),
      element('button', { type: 'button', dataAwPlay: '', hidden: true }, [text('加载视频')]),
      element('a', { href: media.href, className: 'aw-media-source' }, [text(`在 ${provider} 观看`)]),
    ] : [error('视频编号无效')]);
  } else if (name === 'checkbox') {
    wrap(node, 'label', { className: 'aw-checkbox' }, [
      element('input', { type: 'checkbox', checked: Object.hasOwn(attrs, 'checked') && attrs.checked !== 'false', disabled: true }),
      text(label || title),
    ]);
  } else if (name === 'kbd' || name === 'keyboard') {
    wrap(node, 'kbd', { className: 'aw-keyboard' });
  } else if (name === 'label' || name === 'span' || name === 'p') {
    const tone = ['note', 'tip', 'info', 'warning', 'danger'].includes(attrs.type) ? attrs.type : 'note';
    const align = ['start', 'center', 'end'].includes(attrs.align) ? attrs.align : undefined;
    wrap(node, isBlock ? 'div' : 'span', {
      className: name === 'label' ? 'aw-label' : 'aw-text', dataTone: tone, dataAlign: align,
    });
  } else if (name === 'bubble') {
    wrap(node, 'abbr', { className: 'aw-bubble', title: attrs.text || attrs.title });
  } else if (name === 'spoiler' || name === 'hideinline') {
    wrap(node, 'span', { className: 'aw-spoiler', dataAwSpoiler: '', tabIndex: 0, ariaLabel: '隐藏内容，按 Enter 揭示' });
  } else if (name === 'typeit') {
    wrap(node, isBlock ? 'div' : 'span', { className: 'aw-typeit' });
  } else {
    // 保留未知指令里的文字。编辑中的指令也能正常生成页面。
    wrap(node, isBlock ? 'div' : 'span', {}, isBlock ? [...titled(label), ...children] : children);
  }
}

export default function remarkArticleWidgets({ base = '/' } = {}) {
  base = base.replace(/\/$/, '');
  return (tree) => {
    const visit = (node) => {
      if (['textDirective', 'leafDirective', 'containerDirective'].includes(node.type)) {
        renderDirective(node, base, visit);
      } else if (node.type === 'code' && Object.hasOwn(interactiveFences, node.lang)) {
        const kind = { chartjs: 'chart', score: 'abc' }[node.lang] ?? node.lang;
        const label = interactiveFences[node.lang];
        const source = node.value;
        wrap(node, 'figure', { className: 'aw-generated', dataAwRender: kind }, [
          element('figcaption', {}, [text(node.meta?.trim() || label)]),
          element('button', { type: 'button', dataAwRun: '', hidden: true }, [text(`显示${label}`)]),
          element('div', { className: 'aw-output', dataAwOutput: '' }),
          element('p', { className: 'aw-error', dataAwStatus: '', role: 'status', hidden: true }),
          element('details', { className: 'aw-source' }, [
            element('summary', {}, [text('查看源码')]),
            // Astro's syntax highlighter replaces the pre element and its attributes.
            element('div', { dataAwSource: '' }, [element('pre', {}, [element('code', {}, [text(source)])])]),
          ]),
        ]);
      } else {
        node.children?.forEach(visit);
      }
    };
    visit(tree);
  };
}

export function chartConfig(source) {
  const config = JSON.parse(source);
  if (!config || !chartKinds.has(config.type) || !Array.isArray(config.data?.datasets) || !config.data.datasets.length)
    throw new Error('图表需要有效的 type 和至少一个 dataset');
  if (config.options != null && (typeof config.options !== 'object' || Array.isArray(config.options)))
    throw new Error('options 需要是对象');
  return config;
}

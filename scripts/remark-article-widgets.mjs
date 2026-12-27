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

export function bilibiliEmbed(id) {
  if (/^BV[a-zA-Z0-9]{10}$/.test(id))
    return { href: `https://www.bilibili.com/video/${id}/`, src: `https://player.bilibili.com/player.html?bvid=${id}&autoplay=0` };
}

const providers = { github: 'GitHub', gitlab: 'GitLab', gitee: 'Gitee', gitea: 'Gitea' };
const paths = {
  note: 'M5 4h14v11l-5 5H5V4Zm9 16v-5h5M9 8h6m-6 4h3',
  tip: 'M9 17h6M10 21h4M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.4',
  warning: 'M10.3 4.3a2 2 0 0 1 3.4 0l8 13.5a1.6 1.6 0 0 1-1.4 2.2H3.7a1.6 1.6 0 0 1-1.4-2.2L10.3 4.3ZM12 9v4m0 3v.2',
  danger: 'M12 2 3 6v6q1 7 9 10 8-3 9-10V6L12 2ZM12 8v5m0 3v.2',
  chat: 'M5 4h14q2 0 2 2v10q0 2-2 2H9l-6 4V6q0-2 2-2ZM8 9h8m-8 4h5',
  article: 'M6 3h8l5 5v13H5V3h1m8 0v6h5M9 13h6m-6 4h4',
  link: 'M10 14l4-4m-5 1-3 3a3.54 3.54 0 0 0 5 5l3-3m-3-8 3-3a3.54 3.54 0 0 1 5 5l-3 3',
  branch: 'M6 3v12m0 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm3 3a9 9 0 0 0 9-9m0 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  external: 'M6 18 18 6M7 6h11v11',
  waveform: 'M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4',
  video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3',
  play: 'M7 4.5v15l12-7.5Z',
  pause: 'M8 5v14M16 5v14',
  speaker: 'M3 9h4l5-4v14l-5-4H3ZM16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12',
  muted: 'M3 9h4l5-4v14l-5-4H3ZM16 10l5 5m0-5-5 5',
};

function icon(name) {
  return element('svg', {
    viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor',
    strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', ariaHidden: 'true',
  }, [element('path', { d: paths[name] })]);
}

function mediaCaption(title, href, label, symbol) {
  return element('figcaption', {}, [
    icon(symbol),
    element('span', {}, [text(title)]),
    element('a', {
      href, className: 'aw-media-source', target: '_blank', rel: 'noopener',
      title: label, ariaLabel: label, dataI18nLabel: label, dataI18nTitle: label,
    }, [icon('external')]),
  ]);
}

function audioControls() {
  const button = (name, label, first, second) => element('button', {
    className: name, type: 'button', ariaLabel: label, dataI18nLabel: label,
  }, [icon(first), icon(second)]);
  const slider = (name, label, value) => element('input', {
    className: name, type: 'range', min: 0, max: 1, step: name === 'aw-seek' ? 0.001 : 0.05, value,
    ariaLabel: label, dataI18nLabel: label,
  });
  return element('div', { className: 'aw-audio-controls', hidden: true }, [
    button('aw-toggle', '播放音频', 'play', 'pause'),
    element('div', { className: 'aw-scrub' }, [
      slider('aw-seek', '播放进度', 0),
      element('span', { className: 'aw-elapsed' }, [text('0:00')]),
      element('span', { className: 'aw-duration' }, [text('–:––')]),
    ]),
    button('aw-mute', '切换静音', 'speaker', 'muted'),
    slider('aw-volume', '音量', 1),
  ]);
}

// Use a single native link for the entire hit area, including the image and description.
function renderLink(node, { href, title, desc, cover, card, inline, provider, repo, base }) {
  const external = /^https?:/i.test(href);
  const localPage = !external && !/^(?:#|mailto:)/i.test(href) && /\/(?:[?#].*)?$/.test(href);
  const link = { href, ...(localPage ? { dataAstroPrefetch: 'hover' } : {}) };
  const arrow = icon(external ? 'external' : 'arrow');
  const description = desc ? [element('small', { className: 'aw-description' }, [text(desc)])] : [];
  if (!card) {
    wrap(node, 'span', { className: 'aw-cta' }, [
      element('a', link, [element('span', {}, title), arrow]), ...description,
    ]);
    return;
  }

  const src = safeUrl(cover, base);
  const emblem = src
    ? element('img', { src, alt: '', loading: 'lazy', decoding: 'async', dataNoLightbox: '' })
    : icon(provider ? 'branch' : external ? 'link' : 'article');
  const meta = provider ? [
    element('small', { className: 'aw-repo-provider' }, [text(providers[provider] + ' · ' + repo)]),
  ] : [];
  const className = provider ? 'aw-link-card aw-repo' : 'aw-link-card';
  wrap(node, inline ? 'span' : 'div', { className }, [
    element('a', link, [
      element('span', { className: 'aw-emblem', ariaHidden: 'true' }, [emblem]),
      element('span', { className: 'aw-link-copy' }, [
        ...meta, element('span', { className: 'aw-link-title' }, title), ...description,
      ]),
      arrow,
    ]),
  ]);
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

// Sätteri also parses plain colon words (05:10, key:value, :D) as empty directives.
// They must survive both the outer transform and nested title extraction.
function bareText(node) {
  return node.type === 'textDirective' && !node.children?.length && !Object.keys(node.attributes ?? {}).length;
}

function plainText(node) {
  if (bareText(node)) return ':' + node.name;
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
    const heading = attrs.title || (isBlock ? label : '') || labels[tone];
    const headingText = !isBlock && !attrs.title && children.length ? children : [text(heading)];
    wrap(node, 'aside', { className: 'aw-note', dataTone: tone }, [
      element('strong', { className: 'aw-title' }, [icon(tone), element('span', {}, headingText)]),
      ...(isBlock || attrs.title ? children : []),
    ]);
  } else if (name === 'chatbox' && isBlock) {
    wrap(node, 'div', { className: 'aw-chatbox' }, [
      ...(title ? [element('strong', { className: 'aw-title' }, [icon('chat'), text(title)])] : []),
      ...children,
    ]);
  } else if (name === 'chat' && !isInline) {
    const me = Object.hasOwn(attrs, 'me') && attrs.me !== 'false';
    wrap(node, 'div', { className: 'aw-chat', dataMe: me ? '' : undefined }, [
      element('small', {}, [text(attrs.name || (me ? '我' : '对方'))]),
      element('div', { className: 'aw-message' }, children),
    ]);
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
    if (href) renderLink(node, {
      href, card, inline: isInline, base, cover: attrs.cover, desc: attrs.desc,
      title: children.length ? children : [text(title || href)],
    });
    else wrap(node, 'span', {}, [error(title || '链接地址无效')]);
  } else if (Object.hasOwn(repoHosts, name) || name === 'repo') {
    const provider = name === 'repo' ? attrs.provider || 'github' : name;
    const repo = Object.hasOwn(repoHosts, provider) ? repositoryLink(provider, attrs) : undefined;
    if (repo) renderLink(node, {
      ...repo, provider, card: true, inline: isInline, base,
      title: [text(title || repo.repo)], desc: attrs.desc,
    });
    else wrap(node, 'span', {}, [error(title || '仓库地址无效')]);
  } else if (['img', 'inlineimg', 'inline_img', 'inline-img'].includes(name)) {
    const src = safeUrl(attrs.src, base);
    const image = src && element('img', {
      ...(/^\d{1,5}$/.test(attrs.width) && /^\d{1,5}$/.test(attrs.height) && +attrs.width && +attrs.height
        ? { width: +attrs.width, height: +attrs.height } : {}),
      src, alt: attrs.alt ?? label, loading: 'lazy', decoding: 'async',
      ...(isInline ? { className: 'aw-inline-image', dataNoLightbox: '' } : {}),
    });
    if (image && !isInline) wrap(node, 'figure', { className: 'aw-image' }, [
      image, ...(attrs.caption ? [element('figcaption', {}, [text(attrs.caption)])] : []),
    ]);
    else wrap(node, 'span', {}, [image || error(label || '图片地址无效')]);
  } else if (['video', 'audio'].includes(name) && !isInline) {
    const src = safeUrl(attrs.src, base);
    const audio = name === 'audio';
    const heading = title || (audio ? '音频' : '视频');
    wrap(node, 'figure', { className: 'aw-media aw-' + name }, src ? [
      mediaCaption(heading, src, '打开媒体文件', audio ? 'waveform' : 'video'),
      element(name, {
        src, controls: true, preload: audio ? 'metadata' : 'none', ariaLabel: heading,
        ...(!audio ? { playsInline: true, poster: safeUrl(attrs.poster, base) } : {}),
      }),
      ...(audio ? [audioControls()] : []),
    ] : [error('媒体地址无效')]);
  } else if (['bilibili', 'bvideo'].includes(name) && !isInline) {
    const media = bilibiliEmbed(attrs.id ?? '');
    const provider = '哔哩哔哩';
    wrap(node, 'figure', { className: 'aw-media aw-embed', dataAwEmbed: media?.src }, media ? [
      mediaCaption(title || provider, media.href, '在' + provider + '观看', 'video'),
      element('iframe', {
        src: media.src, title: title || provider, loading: 'lazy', allowFullScreen: true,
        allow: 'fullscreen; picture-in-picture; encrypted-media', referrerPolicy: 'strict-origin-when-cross-origin',
      }),
    ] : [error('视频编号无效')]);
  } else if (name === 'checkbox' || name === 'radio') {
    wrap(node, 'label', { className: name === 'radio' ? 'aw-radio' : 'aw-checkbox' }, [
      element('input', { type: name, checked: Object.hasOwn(attrs, 'checked') && attrs.checked !== 'false', disabled: true }),
      element('span', {}, children.length ? children : [text(title)]),
    ]);
  } else if (name === 'kbd' || name === 'keyboard') {
    wrap(node, 'kbd', { className: 'aw-keyboard' });
  } else if (name === 'label' || name === 'span' || name === 'p') {
    const tone = ['note', 'tip', 'info', 'warning', 'danger'].includes(attrs.type) ? attrs.type : 'note';
    const align = ['start', 'center', 'end'].includes(attrs.align) ? attrs.align : undefined;
    wrap(node, isBlock || (name === 'p' && !isInline) ? 'div' : 'span', {
      className: name === 'label' ? 'aw-label' : 'aw-text', dataTone: tone, dataAlign: align,
      dataParagraph: name === 'p' ? '' : undefined,
    }, children.length ? children : [text(title)]);
  } else if (name === 'bubble') {
    wrap(node, 'button', { type: 'button', className: 'aw-bubble', title: attrs.text || attrs.title });
  } else if (name === 'spoiler' || name === 'hideinline') {
    wrap(node, 'span', { className: 'aw-spoiler', dataAwSpoiler: '', tabIndex: 0 }, [
      element('span', {}, children),
    ]);
  } else if (name === 'typeit') {
    wrap(node, isBlock ? 'div' : 'span', { className: 'aw-typeit' }, children.length ? children : [text(title)]);
  } else {
    // 保留未知指令里的文字。编辑中的指令也能正常生成页面。
    wrap(node, isBlock ? 'div' : 'span', {}, isBlock ? [...titled(label), ...children] : children);
  }
}

export default function articleWidgets({ base = '/' } = {}) {
  base = base.replace(/\/$/, '');
  function visit(node) {
    if (bareText(node)) {
      Object.assign(node, text(':' + node.name));
    } else if (['textDirective', 'leafDirective', 'containerDirective'].includes(node.type)) {
      renderDirective(node, base, visit);
    } else if (node.type === 'code' && Object.hasOwn(interactiveFences, node.lang)) {
      const kind = { chartjs: 'chart', score: 'abc' }[node.lang] ?? node.lang;
      const title = node.meta?.trim() || interactiveFences[node.lang];
      const source = node.value;
      wrap(node, 'figure', { className: 'aw-generated', dataAwRender: kind }, [
        element('figcaption', {}, [text(title)]),
        ...(kind === 'mermaid' ? [
          element('div', { dataAwDiagram: title }, [text(source)]),
        ] : [
          element('div', { className: 'aw-output', dataAwOutput: '' }),
          element('p', { className: 'aw-error', dataAwStatus: '', role: 'status', hidden: true }),
          element('button', { type: 'button', dataAwRun: '', hidden: true }, [text('重试')]),
        ]),
        element('details', { className: 'aw-source' }, [
          element('summary', {}, [text('查看源码')]),
          // Native code nodes preserve YAML indentation. Plain text nodes strip it after line breaks.
          element('div', { dataAwSource: '' }, [{ type: 'code', value: source }]),
        ]),
      ]);
    } else {
      node.children?.forEach(visit);
    }
  }

  function transform(node, ctx) {
    if (node.type === 'code' && !Object.hasOwn(interactiveFences, node.lang)) return;
    // One replacement per outer widget keeps nested tabs and labels together.
    for (let parent = ctx.parent(node); parent; parent = ctx.parent(parent)) {
      if (parent.type.endsWith('Directive')) return;
    }
    if (bareText(node)) {
      ctx.replaceNode(node, text(':' + node.name));
      return;
    }
    const widget = structuredClone(node);
    visit(widget);
    ctx.replaceNode(node, widget);
    ctx.data.astro.frontmatter.themeHasWidgets = true;
  }

  return {
    // Include the deployment path and transform version in Astro's Markdown cache key.
    name: `echo-widgets-v9:${base}`,
    textDirective: transform, leafDirective: transform, containerDirective: transform, code: transform,
  };
}

// GFM emits a disabled checkbox followed by plain text, with no associated label.
export function taskLabels() {
  return {
    name: 'echo-task-labels-v1',
    element: {
      filter: ['input'],
      visit(node, ctx) {
        if (node.properties?.type !== 'checkbox' || node.properties.ariaLabel) return;
        const item = ctx.parent(node);
        if (!item?.properties?.className?.includes('task-list-item')) return;
        const label = ctx.textContent(item).trim();
        if (label) ctx.setProperty(node, 'ariaLabel', label);
      },
    },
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

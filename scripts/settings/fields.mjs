// A field owns exactly one write path. Presentation can change without migrating user files.
const fields = [];
const main = 'src/config.ts';
function group(section, card, file, block, rows) {
  for (const [key, label, type, hint = '', min, max] of rows) {
    fields.push({ section, card, file, block, key, id: block + '.' + key, label, type, hint, min, max });
  }
}

group('站点与作者', '站点信息', main, 'siteConfig', [
  ['title', '站点名称', 'required', '浏览器标题、订阅和友链申请资料共用。'],
  ['publicUrl', '发布地址', 'text', 'GitHub Pages 自动部署或本地预览可留空。其他平台填写完整网址，含部署子路径。改完重启开发服务。'],
  ['subtitle', '副标题', 'text', '用于首页标题、个人卡和文章侧栏，也是关于页座右铭的备用文字。'],
  ['description', '站点简介', 'long', '搜索引擎、分享摘要、友链和订阅共用。留空依次取作者简介、副标题、站名。'],
  ['since', '建站日期', 'date', '只计算运行天数。版权起始年份在「页脚与 404」设置。'],
  ['favicon', '浏览器图标', 'image', '例如 /favicon.svg，对应 public/favicon.svg。'],
]);
group('站点与作者', '作者资料', main, 'authorConfig', [
  ['name', '作者昵称', 'required', '首页、关于页、文章和页脚共用。'],
  ['avatar', '作者头像', 'image', '首页、关于页和文章侧栏共用。导航未单设图标时也会使用。'],
  ['bio', '个人简介', 'long', '首页和文章侧栏共用。关于页可另写简介。'],
  ['techStack', '个人标签', 'list', '每行一个，按顺序显示。清空可隐藏。'],
  ['motto', '作者座右铭', 'text', '关于页和文章作者卡共用。留空时使用站点副标题。'],
]);
group('外观与配色', '博客默认外观', main, 'themeConfig', [
  ['accentHue', '主题色相', 'hue', '拖动滑杆或点选色板。读者保存的个人色相优先。', 0, 360],
  ['defaultTheme', '默认明暗', 'choice', '首次访问时使用，已有读者的选择优先。'],
  ['font.proseSize', '正文字号', 'size', '以 rem 为单位，按浏览器默认 16 px 换算。', 0.875, 1.5],
  ['aurora.enable', '背景极光', 'switch', '关闭后隐藏背景光晕和读者端的极光开关。'],
  ['imageLightbox', '点击图片放大', 'switch', '适用于正文和说说中的图片。'],
]);
group('外观与配色', '读者可调整的选项', main, 'displayConfig', [
  ['enable', '读者外观面板', 'switch', '控制博客导航中的外观入口。'],
  ['accentHue', '允许调整色相', 'switch', '只控制读者的滑杆，博客默认色相在上方设置。'],
  ['aurora', '允许调整极光', 'switch', '需要开启博客背景极光。'],
  ['language', '显示语言选项', 'switch'],
]);
group('导航与社交', '导航栏', main, 'navConfig', [
  ['menu', '导航菜单', 'menu', '拖动手柄或点箭头调整同级顺序。关闭的页面会自动从导航隐藏。'],
  ['logo.image', '导航图标', 'image', '留空时使用作者头像。'],
  ['featureGroup.label', '更多菜单名称', 'required', '自动收纳未单独列出的图库、工具和时间轴。'],
  ['tools.search', '导航搜索按钮', 'switch', '只隐藏按钮，快捷键和 404 页入口由站内搜索控制。'],
  ['tools.random', '随机文章按钮', 'switch'],
  ['tools.theme', '明暗切换按钮', 'switch', '控制导航按钮，不改变默认明暗。'],
]);
group('导航与社交', '社交账号', main, 'authorConfig', [
  ['social', '社交链接', 'social', '首页和关于页使用全部可见链接，文章作者卡使用前三个。可单独设置导航栏入口。'],
]);
group('公告与工具', '顶部公告', main, 'announcementConfig', [
  ['enable', '显示站点公告', 'switch', '沉浸式图库中自动隐藏。'],
  ['text', '公告内容', 'required', '建议使用一句简短的话。'],
  ['link', '公告链接', 'url', '可留空，也可填写 / 开头的站内路径或完整网址。'],
  ['linkText', '链接文字', 'required'],
  ['dismissible', '允许读者关闭', 'switch'],
  ['id', '公告标识', 'required', '更换标识后，之前关闭过公告的读者也能看到新公告。'],
]);
group('公告与工具', '悬浮工具栏', main, 'fabConfig', [
  ['enable', '悬浮工具栏', 'switch'],
  ['top', '返回顶部', 'switch'],
  ['comment', '直达评论区', 'switch', '评论功能启用时生效。'],
]);
const home = (card, rows) => group('首页布局', card, 'src/data/home.ts', 'homeConfig', rows);
home('文章与分类筛选', [
  ['postsPerPage', '每页文章数', 'number', '置顶文章不占分页名额。', 1],
  ['filterBar', '分类筛选栏', 'switch', '需要开启「全部文章」页面。'],
  ['filterMax', '常用分类数量', 'number', '按文章数从多到少展示。', 1],
]);
home('首页卡片', [
  ['tiles.profile', '个人卡片', 'switch'],
  ['tiles.categories', '分类卡片', 'switch', '关闭分类页后卡片仍可显示，但不可跳转。'],
  ['tiles.tags', '标签卡片', 'switch', '只控制首页，不改变标签目录。'],
  ['tagsLimit', '首页标签数量', 'number', '填 0 隐藏标签卡片。', 0],
]);
home('说说预览', [
  ['moments.enable', '首页最新说说', 'switch', '只控制首页预览，不改变说说页和搜索。'],
  ['moments.limit', '说说数量', 'number', '填 0 隐藏。', 0],
]);
const article = (card, rows) => group('文章阅读', card, 'src/data/article.ts', 'articleConfig', rows);
article('头图信息', [
  ['meta.date', '头图显示日期', 'switch'],
  ['meta.readingTime', '头图显示阅读时间', 'switch'],
  ['meta.wordCount', '头图显示字数', 'switch'],
  ['meta.category', '头图显示分类', 'switch'],
]);
article('作者与推荐', [
  ['sidebar.author', '侧栏作者卡', 'switch'],
  ['sidebar.info', '文章信息卡', 'switch', '包含专注阅读入口。'],
  ['sidebar.featuredTitle', '推荐卡标题', 'required'],
  [
    'sidebar.featured',
    '推荐阅读',
    'posts',
    '默认关闭，选中文章后按顺序显示，清空选择即可关闭。单篇 sidebarPosts 优先。',
  ],
  ['sidebar.recentTitle', '最近更新标题', 'required', '仅用于文章侧栏，不改变 404 推荐。'],
  ['sidebar.recentLimit', '最近更新数量', 'number', '默认 0，填正数开启，自动跳过已推荐的文章。', 0],
]);
article('目录与阅读工具', [
  ['code.maxHeight', '代码块最大高度', 'number', '单位为像素，填 0 不限制。', 0],
  ['focusMode', '专注阅读入口', 'switch', '位于文章侧栏的信息卡内。'],
  ['toc', '文章目录', 'switch', '目录优先显示在侧栏顶部。单篇可用 toc: false 关闭。'],
  ['sidebar.tocDepth', '目录层级', 'number', '2 只显示二级标题，3 也显示三级标题。', 2, 3],
]);
article('延伸阅读', [
  ['prevNext', '上一篇与下一篇', 'switch'],
  ['related.enable', '相关文章', 'switch'],
  ['related.limit', '相关文章数量', 'number', '按分类和标签匹配。', 1],
]);
article('过时提醒、版权与分享', [
  ['expire.days', '过时提醒天数', 'number', '距最后一次更新超过该天数时提醒，填 0 关闭。', 0],
  ['copyright.enable', '文章版权声明', 'switch'],
  ['copyright.license', '文章许可协议名称', 'required', '仅用于文章末尾。页脚的主题代码协议单独设置。'],
  ['copyright.url', '许可协议网址', 'url'],
  ['share.enable', '分享按钮', 'switch'],
]);
// Page switches share the same lookup table as the controls for each page.
const pages = {
  posts: [
    '全部文章',
    '控制 /posts/ 和首页分类筛选，不会关闭文章详情。',
    [['defaultView', '默认视图', 'choice', '只影响全部文章页。读者保存的视图优先。']],
  ],
  archive: [
    '归档',
    '按年份查看文章。',
    [['stats', '归档统计', 'switch', '显示文章、字数、分类和标签总数。']],
  ],
  categories: [
    '分类',
    '控制目录和分类详情。首页卡片可独立显示。',
    [
      ['compactAfter', '紧凑显示阈值', 'number', '分类数超过该值时显示搜索栏，填 0 始终紧凑。', 0],
      ['featuredLimit', '紧凑目录大卡数量', 'number', '填 0 全部使用小卡。', 0],
      ['previewLimit', '每类预览文章数', 'number', '填 0 隐藏文章标题。', 0],
    ],
  ],
  tags: [
    '标签',
    '控制目录和标签详情。首页标签数量单独设置。',
    [
      ['minCount', '最低文章数', 'number', '仅筛选标签目录。', 1],
      ['limit', '目录标签上限', 'number', '先按文章数筛选，再限制数量。填 0 不限。', 0],
      ['featuredLimit', '突出显示的标签数', 'number', '仅在按热度排序时生效。', 0],
    ],
  ],
  series: ['系列', '同时控制文章旁的系列入口。'],
  moments: [
    '说说',
    '关闭后首页预览和说说搜索一并隐藏。',
    [['columns', '说说最大列数', 'number', '窄屏自动使用一列。', 1, 3]],
  ],
  friends: ['友链'],
  about: [
    '关于',
    '只控制关于页，不隐藏首页和文章里的作者资料。',
    [
      ['intro', '关于页简介', 'long', '单独填写只影响关于页，留空时沿用作者简介。'],
      ['tags', '关于页标签', 'list', '每行一个，例如摄影、散步。清空可隐藏。'],
      ['skills', '技能列表', 'list', '每行一个，例如 Astro 或 TypeScript。'],
      ['experienceTitle', '经历标题', 'text', '留空显示「我的经历」。'],
      ['experiences', '经历与手记', 'journey', '选择起止月份即可生成生涯时间轴。点击预览中的名称可编辑对应经历。选择“自由填写”可以写手记。清空所有条目后隐藏。'],
      ['story', '关于页正文', 'long', '支持 Markdown。清空可隐藏。'],
    ],
  ],
  guestbook: ['留言板', '写留言需启用 Twikoo，未接入时只显示空状态。'],
  gallery: [
    '图库',
    '保留原图和图库数据。',
    [['layout', '图库布局', 'choice', '沉浸式布局隐藏公告、页脚和悬浮工具。']],
  ],
  tools: ['工具'],
  timeline: ['时间轴'],
};
for (const [key, [name, hint = '', rows = []]] of Object.entries(pages)) {
  const file = 'src/data/' + key + '.ts';
  const block = key + 'Config';
  group('页面管理', '页面开关', file, block, [
    ['enable', name + '页', 'switch', ('/' + key + '/  ' + hint).trim()],
  ]);
  group('页面管理', name + '页', file, block, rows);
}

group('页面管理', '评论服务', main, 'commentDefaults', [
  ['provider', '评论服务', 'choice', '文章、说说和留言板共用。选择 Twikoo 后填写公开服务地址。'],
  ['envId', 'Twikoo 环境 ID 或服务地址', 'text', '仅填写公开的云环境 ID 或 HTTP(S) 服务地址，不要填写管理密钥。'],
  ['region', 'Twikoo 区域', 'text', '可选，按服务端配置填写。'],
]);

group('搜索与收录', '站内搜索', main, 'searchConfig', [
  ['enable', '站内搜索', 'switch', '控制搜索索引、导航搜索、快捷键和 404 页搜索入口。'],
  ['hotkey', '搜索快捷键', 'switch', 'Ctrl / ⌘ + K 或斜杠键。隐藏导航按钮后仍可用。'],
  ['moments', '搜索说说', 'switch', '只影响搜索结果，不改变首页预览。'],
  ['limit', '搜索结果上限', 'number', '同时限制初始推荐数量。', 1],
  [
    'indexChars',
    '每条正文索引字数',
    'number',
    '用于文章和说说。填 0 不索引正文，保留标题等公开信息。',
    0,
  ],
  ['initialLimit', '初始推荐条数', 'number', '本地搜索未输入时展示，最多为结果上限。', 0],
  ['timeoutSeconds', '搜索超时秒数', 'number', '允许 1 到 60 秒。', 1, 60],
]);
group('搜索与收录', '订阅与搜索引擎', main, 'seoConfig', [
  ['rss.enable', 'RSS 订阅', 'switch', '关闭后隐藏订阅入口，订阅文件不再包含文章。'],
  ['rss.limit', '订阅文章上限', 'number', '', 1],
  ['sitemap.enable', '站点地图', 'switch', '仅正式构建生成。'],
  ['jsonLd', '搜索引擎结构化数据', 'switch'],
  ['defaultImage', '默认分享图', 'image', '没有文章封面时使用，留空则不输出。'],
]);
group('页脚与 404', '页脚信息', main, 'footerConfig', [
  ['note', '页脚寄语', 'text', '留空隐藏。'],
  ['startYear', '版权起始年份', 'number', '只影响版权年份，不影响建站天数。', 1000, 9999],
  ['runtime', '显示已运行天数', 'switch'],
  ['poweredBy', '显示框架与主题署名', 'switch'],
]);
group('页脚与 404', '找不到页面时', 'src/data/404.ts', 'errorPageConfig', [
  ['title', '404 标题', 'required'],
  ['text', '404 提示', 'long'],
  ['recommend', '推荐最近文章', 'switch'],
  ['recentTitle', '404 推荐标题', 'required', '与文章侧栏的最近更新标题分开设置。'],
  ['recentLimit', '404 推荐篇数', 'number', '填 0 隐藏推荐。', 0],
]);
const choices = {
  'commentDefaults.provider': { none: '关闭', twikoo: 'Twikoo' },
  'themeConfig.defaultTheme': { light: '浅色', dark: '深色', system: '跟随系统' },
  'postsConfig.defaultView': { grid: '海报墙', list: '文章列表' },
  'galleryConfig.layout': { wall: '沉浸式瀑布流', albums: '相册分组' },
};
// Each dependency refers to the real switch or limit. Never clear a child value.
const dependencies = {
  'displayConfig.enable': ['displayConfig.accentHue', 'displayConfig.aurora', 'displayConfig.language'],
  'themeConfig.aurora.enable': ['displayConfig.aurora'],
  'announcementConfig.enable': [
    'announcementConfig.text',
    'announcementConfig.link',
    'announcementConfig.dismissible',
  ],
  'announcementConfig.link': ['announcementConfig.linkText'],
  'announcementConfig.dismissible': ['announcementConfig.id'],
  'fabConfig.enable': ['fabConfig.top', 'fabConfig.comment'],
  'postsConfig.enable': ['homeConfig.filterBar'],
  'homeConfig.filterBar': ['homeConfig.filterMax'],
  'homeConfig.tiles.tags': ['homeConfig.tagsLimit'],
  'homeConfig.tiles.profile': ['authorConfig.techStack'],
  'momentsConfig.enable': ['homeConfig.moments.enable', 'searchConfig.moments'],
  'homeConfig.moments.enable': ['homeConfig.moments.limit'],
  'articleConfig.sidebar.info': ['articleConfig.focusMode'],
  'articleConfig.sidebar.recentLimit': ['articleConfig.sidebar.recentTitle'],
  'articleConfig.toc': ['articleConfig.sidebar.tocDepth'],
  'articleConfig.related.enable': ['articleConfig.related.limit'],
  'articleConfig.copyright.enable': ['articleConfig.copyright.license', 'articleConfig.copyright.url'],
  'searchConfig.enable': [
    'navConfig.tools.search',
    'searchConfig.hotkey',
    'searchConfig.limit',
    'searchConfig.indexChars',
    'searchConfig.initialLimit',
    'searchConfig.timeoutSeconds',
    'searchConfig.moments',
  ],
  'seoConfig.rss.enable': ['seoConfig.rss.limit'],
  'errorPageConfig.recommend': ['errorPageConfig.recentLimit'],
  'errorPageConfig.recentLimit': ['errorPageConfig.recentTitle'],
};
export const byId = new Map(fields.map((field) => [field.id, field]));
if (fields.length !== byId.size) throw Error('配置面板存在重复字段。');
for (const field of fields) {
  if (field.section === '页面管理' && field.block !== 'commentDefaults' && field.key !== 'enable') field.requires = [field.block + '.enable'];
}
for (const [parent, children] of Object.entries(dependencies)) {
  for (const id of children) (byId.get(id).requires ??= []).push(parent);
}
// Include indirect prerequisites in outer-to-inner order, e.g. page → filter → limit.
function prerequisites(id, path = []) {
  if (path.includes(id) || !byId.has(id)) throw Error('无效的设置依赖 ' + [...path, id].join(' → '));
  const parents = byId.get(id).requires ?? [];
  return parents.flatMap((parent) => [...prerequisites(parent, [...path, id]), parent]);
}
const requirements = fields.map((field) => [...new Set(prerequisites(field.id))]);
fields.forEach((field, i) => {
  if (requirements[i].length) field.requires = requirements[i];
  if (field.type === 'choice') field.choices = choices[field.id];
});
export default fields;

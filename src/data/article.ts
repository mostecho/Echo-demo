export const articleConfig = {
  /** 文章头图上显示的信息，不想要的设为 false */
  meta: { date: true, readingTime: true, wordCount: true, category: true },
  /** 文章侧栏。推荐阅读填写文章地址中 /posts/ 后的部分，按数组顺序展示。 */
  sidebar: {
    author: true,
    info: true,
    featuredTitle: '推荐阅读',
    featured: [] as string[], // 留空隐藏，单篇文章可用 sidebarPosts 指定
    recentTitle: '最近更新',
    tocDepth: 3 as 2 | 3,
    recentLimit: 0, // 0 隐藏最近更新
  },
  /** 右栏的目录（单篇文章可以在 Front Matter 里写 toc: false 关闭） */
  toc: true,
  /** 「专注阅读」按钮：压暗四周只留正文，Esc 退出 */
  focusMode: true,
  /** 文章底部的上一篇 / 下一篇 */
  prevNext: true,
  /** 相关文章：按共同标签和同分类推荐。limit 是推荐几篇 */
  related: { enable: true, limit: 3 },
  /**
   * 过时提醒：文章超过 days 天没更新，开头会提示内容可能过时。days 写 0 关闭。
   * text 里的 {days}（天数）和 {date}（最后更新日期）会被替换
   */
  expire: {
    days: 365,
    text: '这篇文章最后更新于 {date}，距今已有 {days} 天，其中的内容可能已经过时。',
  },
  /** 文章末尾的版权声明（单篇可用 copyright: false 关闭）。license / url 换成你选择的协议 */
  copyright: {
    enable: true,
    license: 'CC BY-NC-SA 4.0',
    url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans',
  },
  /** 分享：复制链接、系统分享面板（支持的浏览器上出现），以及下面列出的平台 */
  share: {
    enable: true,
    /** 按顺序显示，删去不需要的平台。微信在点击后生成当前文章的二维码。 */
    platforms: ['wechat', 'qq', 'weibo', 'x', 'telegram', 'whatsapp', 'facebook', 'linkedin', 'email'],
  },
  /**
   * 赞赏，默认关闭。开启后在文章末尾显示收款码。
   * 例：list: [{ name: '微信', qrcode: '/reward/wechat.png' }, { name: '支付宝', qrcode: '/reward/alipay.png' }]
   */
  reward: {
    enable: false,
    title: '感谢你的赞赏',
    desc: '你的支持是我继续写下去的动力。',
    list: [] as { name: string; qrcode: string }[],
  },
  /** 代码块的最大高度（px），超出后内部滚动。0 为不限制。例：480 */
  code: { maxHeight: 0 },
  /** 加密文章（Front Matter 里写 encrypted: true 和 password）的提示文字 */
  encrypted: {
    title: '这篇文章已加密',
    placeholder: '输入密码',
    button: '解锁',
    wrong: '密码不对，再试一次',
  },
};

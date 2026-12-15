import type { IconKey } from '../config';

/** /guestbook 页的设置与内容。enable: false 时不生成页面。 */
export const guestbookConfig = {
  enable: false,
  title: '留言板',
  description: '想说什么都可以，友链申请也可以。',
  icon: 'message' as IconKey,
};

import { toggleTheme } from '../../lib/motion';
import { useLanguage } from '../../lib/useLanguage';
import { Icon } from './Icon';

/** 图标靠 CSS 变体切换，避免服务端与客户端读取主题不一致 */
export default function ThemeButton({ className = '' }: { className?: string }) {
  const t = useLanguage();
  return (
    <button
      type="button"
      aria-label={t('切换明暗主题')} title={t('切换明暗主题')}
      onClick={toggleTheme}
      className={`grid size-10 place-items-center rounded-full text-fg-2 transition-[color,scale] hover:text-fg motion-safe:active:scale-90 ${className}`}
    >
      <Icon name="sun" size={20} className="hidden dark:block" />
      <Icon name="moon" size={20} className="dark:hidden" />
    </button>
  );
}

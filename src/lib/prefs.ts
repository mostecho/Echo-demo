import { languageChange, parseLanguage, type Language } from './i18n';
import { motionChange, motionLevels, type MotionLevel } from './motion';

/** 读者的外观偏好，保存在浏览器里，覆盖 config.ts 里的默认值 */
export interface Prefs {
  /** 主色色相 0-360 */
  hue?: number;
  /** 'off' 关闭背景极光 */
  aurora?: 'off';
  motion?: MotionLevel;
  language?: Language;
}

export type DisplayDefaults = { hue: number; language: Language; motion: MotionLevel };

const KEY = 'prefs';

export function getPrefs(): Prefs {
  try {
    const prefs = JSON.parse(localStorage.getItem(KEY) || '{}') ?? {};
    if (prefs.motion === 'standard' || prefs.motion === 'full') prefs.motion = 'on';
    const { hue, aurora, motion, language } = prefs;
    return {
      hue: Number.isFinite(hue) && hue >= 0 && hue <= 360 ? hue : undefined,
      aurora: aurora === 'off' ? 'off' : undefined,
      motion: motionLevels.find(level => level === motion),
      language: parseLanguage(language),
    };
  } catch {
    return {};
  }
}

/** 把读者的外观偏好写到 <html> 上。head 里的内联脚本在首屏前做同样的事 */
export function applyPrefs(p: Prefs, defaults: DisplayDefaults) {
  const r = document.documentElement;
  r.style.setProperty('--accent-h', String(p.hue ?? defaults.hue));
  p.aurora === 'off' ? (r.dataset.aurora = 'off') : delete r.dataset.aurora;
  const motion = motionLevels.find(level => level === p.motion) ?? defaults.motion;
  if (r.dataset.motionChoice !== motion) {
    r.dataset.motionChoice = motion;
    document.dispatchEvent(new Event(motionChange));
  }
  const selected = parseLanguage(p.language);
  const language = selected ?? defaults.language;
  r.lang = selected ?? r.dataset.sourceLang ?? defaults.language;
  if (r.dataset.language !== language) {
    r.dataset.language = language;
    document.dispatchEvent(new Event(languageChange));
  }
}

export function savePrefs(p: Prefs) {
  try {
    Object.keys(p).length ? localStorage.setItem(KEY, JSON.stringify(p)) : localStorage.removeItem(KEY);
  } catch {
    /* 隐私模式下 localStorage 可能不可用，忽略即可 */
  }
}

import { AnimatePresence, LazyMotion, domAnimation, m as motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { motionLevels, SPRING } from '../../lib/motion';
import { useMotionOff, useSystemMotionOff } from '../../lib/useMotion';
import { applyPrefs, getPrefs, savePrefs, type DisplayDefaults, type Prefs } from '../../lib/prefs';
import { languageNames, languages, parseLanguage } from '../../lib/i18n';
import { useLanguage } from '../../lib/useLanguage';
import { Icon } from './Icon';

export interface DisplayOptions {
  accentHue: boolean;
  aurora: boolean;
  language: boolean;
  defaults: DisplayDefaults;
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-[rgb(var(--fg-rgb)/0.18)]'}`}>
      <span className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow motion-safe:transition-transform" style={{ transform: `translateX(${on ? 16 : 0}px)` }} />
    </button>
  );
}

/** 读者的外观与界面语言偏好，保存在浏览器里 */
export default function DisplayPanel({ open, onClose, options }: { open: boolean; onClose: () => void; options: DisplayOptions }) {
  const [prefs, setPrefs] = useState<Prefs>({});
  const opener = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { defaults } = options;
  const t = useLanguage();
  const disabled = useMotionOff();
  const systemOff = useSystemMotionOff();
  const choice = motionLevels.find(level => level === prefs.motion) ?? defaults.motion;

  useEffect(() => {
    if (!open) return;
    setPrefs(getPrefs());
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.focus();
    return () => opener.current?.focus({ preventScroll: true });
  }, [open]);

  const set = (patch: Prefs) => {
    const next = { ...prefs, ...patch };
    (Object.keys(next) as (keyof Prefs)[]).forEach((k) => next[k] === undefined && delete next[k]);
    setPrefs(next);
    applyPrefs(next, defaults);
    savePrefs(next);
  };
  const reset = () => {
    setPrefs({});
    applyPrefs({}, defaults);
    savePrefs({});
  };

  const hue = prefs.hue ?? defaults.hue;

  return (
    <LazyMotion features={domAnimation}>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-[57]" onClick={onClose} />
            <motion.div
              ref={panel}
              role="dialog"
              aria-label={t('外观设置')}
              tabIndex={-1}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.stopPropagation();
                  onClose();
                }
              }}
              initial={disabled ? false : { opacity: 0, x: -10, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -8, scale: 0.96 }}
              transition={disabled ? { duration: 0 } : { ...SPRING, opacity: { duration: 0.14 } }}
              className="fixed bottom-4 left-4 right-4 z-[58] max-h-[calc(100dvh-2rem)] origin-left overflow-y-auto rounded-[1.5rem] border border-line bg-[var(--pop)] p-4 shadow-[inset_0_1px_0_var(--glass-hi),var(--shadow-lift)] focus:outline-none sm:w-80 lg:bottom-auto lg:left-[4.75rem] lg:right-auto lg:top-1/2 lg:-translate-y-1/2"
              data-lenis-prevent
            >
              <div className="mb-4 flex items-center justify-between gap-2 px-1">
                <h2 className="display-heading flex items-center gap-2.5 text-base font-semibold">
                  <span className="grid size-8 place-items-center rounded-xl bg-accent-soft text-accent"><Icon name="sliders" size={16} /></span>
                  {t('外观')}
                </h2>
                <button type="button" onClick={onClose} aria-label={t('关闭外观设置')} className="press grid size-8 place-items-center rounded-full text-fg-2 hover:bg-accent-soft hover:text-accent"><Icon name="close" size={16} /></button>
              </div>
              <div className="space-y-2">
                {options.accentHue && (
                  <div className="rounded-2xl border border-line bg-[rgb(var(--fg-rgb)/0.04)] px-3.5 pb-4 pt-3">
                    <div className="mb-3 flex items-center justify-between text-sm text-fg-2">
                      <span className="flex items-center gap-2"><Icon name="palette" size={15} />{t('主色')}</span>
                      <span className="flex items-center gap-1.5 text-xs tabular-nums"><span className="size-2.5 rounded-full bg-accent" />{hue}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={hue}
                      onChange={(e) => set({ hue: +e.target.value })}
                      aria-label={t('主色色相')}
                      className="hue-slider w-full cursor-pointer"
                    />
                  </div>
                )}
                {options.aurora && (
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-line px-3.5 py-3 text-sm text-fg-2">
                    <span className="flex items-center gap-2"><Icon name="sparkles" size={15} />{t('背景极光')}</span>
                    <Switch label={t('背景极光')} on={prefs.aurora !== 'off'} onChange={(v) => set({ aurora: v ? undefined : 'off' })} />
                  </div>
                )}
                <fieldset disabled={systemOff} className="min-w-0 rounded-2xl border border-line px-3.5 py-3 text-sm text-fg-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2"><Icon name="play" size={15} />{t('动态效果')}</span>
                    <Switch label={t('动态效果')} on={!systemOff && choice === 'on'} onChange={enabled => {
                      const level = enabled ? 'on' : 'off';
                      set({ motion: level === defaults.motion ? undefined : level });
                    }} />
                  </div>
                  {systemOff && <p className="mt-2 text-xs">{t('系统已开启减少动态效果')}</p>}
                </fieldset>
                {options.language && (
                  <fieldset className="min-w-0 rounded-2xl border border-line px-3.5 pb-3 pt-1.5 text-sm text-fg-2">
                    <legend className="px-1">{t('界面语言')}</legend>
                    <div className="grid grid-cols-3 gap-1 rounded-full bg-[rgb(var(--fg-rgb)/0.055)] p-0.5">
                      {languages.map((language) => (
                        <label key={language} className="cursor-pointer">
                          <input
                            type="radio"
                            name="interface-language"
                            value={language}
                            className="peer sr-only"
                            checked={language === (parseLanguage(prefs.language) ?? defaults.language)}
                            onChange={() => set({ language: language === defaults.language ? undefined : language })}
                          />
                          <span lang={language} className="grid min-h-9 place-items-center whitespace-nowrap rounded-full px-1 text-xs peer-checked:bg-accent-soft peer-checked:font-semibold peer-checked:text-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                            {languageNames[language]}
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
              </div>
              <button type="button" onClick={reset} className="press mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-full text-xs text-fg-2 hover:bg-accent-soft hover:text-accent">
                {t('恢复默认')}
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}

export type Theme = 'dark' | 'light';

export const motionLevels = ['off', 'on'] as const;
export type MotionLevel = (typeof motionLevels)[number];
export const motionChange = 'blog:motion';
export const reduced = () => document.documentElement.dataset.motion === 'off';

/** 三条共用的弹簧曲线，由真实弹簧方程采样得到，与 CSS 变量 --spring-* 保持一致 */
export const SPRING = { type: 'spring', stiffness: 400, damping: 30 } as const;
export const SPRING_SOFT = { type: 'spring', stiffness: 170, damping: 26 } as const;
export const SPRING_BOUNCY = { type: 'spring', stiffness: 300, damping: 16 } as const;

export const EASE_SPRING =
  'linear(0, 0.0207, 0.0743, 0.1495, 0.2375, 0.3312, 0.4255, 0.5163, 0.6012, 0.6783, 0.7469, 0.8065, 0.8573, 0.8997, 0.9344, 0.9621, 0.9836, 0.9999, 1.0117, 1.0197, 1.0248, 1.0275, 1.0284, 1.0279, 1.0264, 1.0243, 1.0219, 1.0192, 1.0165, 1.014, 1.0115, 1.0093, 1.0073, 1.0056, 1.0042, 1.0029, 1)';

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

let pendingTheme: { theme: Theme; transition: ViewTransition } | undefined;

/** 切换主题时只对视口快照做短淡入。 */
function setTheme(next: Theme) {
  const root = document.documentElement;
  const apply = () => {
    root.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {}
  };
  if (pendingTheme) {
    pendingTheme.transition.skipTransition();
    pendingTheme = undefined;
    root.classList.remove('theme-vt');
    return apply();
  }
  if (!document.startViewTransition || reduced()) return apply();

  root.classList.add('theme-vt');
  const transition = document.startViewTransition(() => {
    if (pendingTheme?.transition === transition) apply();
  });
  pendingTheme = { theme: next, transition };
  const complete = () => {
    if (pendingTheme?.transition !== transition) return;
    pendingTheme = undefined;
    root.classList.remove('theme-vt');
  };
  void transition.ready.catch(() => {});
  void transition.finished.then(complete, complete);
}

export function toggleTheme() {
  setTheme((pendingTheme?.theme ?? getTheme()) === 'dark' ? 'light' : 'dark');
}

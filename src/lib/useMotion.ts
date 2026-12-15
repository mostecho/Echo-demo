import { useSyncExternalStore } from 'react';
import { motionChange, reduced } from './motion';

function subscribe(update: () => void) {
  document.addEventListener(motionChange, update);
  return () => document.removeEventListener(motionChange, update);
}

export function useMotionOff() {
  return useSyncExternalStore(subscribe, reduced, () => true);
}

export function useSystemMotionOff() {
  return useSyncExternalStore(subscribe, () => matchMedia('(prefers-reduced-motion: reduce)').matches, () => false);
}

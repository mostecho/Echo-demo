import type { IconKey } from '../config';

export interface Experience {
  period: string;
  title: string;
  detail?: string;
  href?: string;
  icon?: IconKey;
  color?: string;
  track?: 'above' | 'below';
}

export { careerLayout } from './career-layout.mjs';

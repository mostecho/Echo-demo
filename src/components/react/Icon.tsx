import { github, x } from '../../lib/brand-icons.mjs';
import { glyphs } from '../../lib/lucide.mjs';
import type { SVGProps } from 'react';
import type { IconKey } from '../../config';

function brand({ viewBox, path }: typeof github) {
  return function BrandIcon(props: SVGProps<SVGSVGElement>) {
    return (
      <svg viewBox={viewBox} {...props}>
        <path fill="currentColor" d={path} />
      </svg>
    );
  };
}

export const ICONS = {
  ...glyphs,
  github: brand(github),
  x: brand(x),
} satisfies Record<IconKey, unknown>;

export type IconName = IconKey;

export function Icon({ name, size = 20, strokeWidth = 1.75, className }: { name: IconName; size?: number; strokeWidth?: number; className?: string }) {
  const C = ICONS[name];
  return <C width={size} height={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}

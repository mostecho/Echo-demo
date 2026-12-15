import { useState, type CSSProperties } from 'react';
import { hash } from '../../lib/format';
import { sitePath } from '../../lib/paths';

/** 精选的 6 个色相：朱砂、青、钴蓝、琥珀、苔绿、玫红 */
const HUES = [32, 188, 225, 78, 146, 352];

interface Props {
  slug: string;
  title: string;
  cover?: string;
  priority?: boolean;
}

/** 有封面图就铺满；没有就生成瑞士海报风封面：网格线、圆环、描边大字 */
export function Cover({ slug, title, cover, priority }: Props) {
  // 外链封面加载失败（图床挂了、被删了）时，退回自动生成的海报封面
  const [failed, setFailed] = useState<string>();
  if (cover && cover !== failed) {
    return (
      <img
        src={sitePath(cover)} alt="" loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined} decoding="async" draggable={false}
        ref={img => {
          if (img?.complete && !img.naturalWidth) setFailed(cover);
        }}
        onError={() => setFailed(cover)}
        className="absolute inset-0 h-full w-full object-cover"
      />
    );
  }
  const h = hash(slug);
  const hue = HUES[h % HUES.length];
  const id = `g${h}`;
  const mark = Array.from(title.replace(/\s/g, '')).slice(0, 2).join('');
  const ring = (h >> 3) % 2 === 0;
  const bg = `oklch(0.27 0.075 ${hue})`;
  const hot = `oklch(0.7 0.17 ${hue})`;
  const style: CSSProperties = { backgroundColor: bg };
  return (
    <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" style={style} aria-hidden="true">
      <defs>
        <pattern id={id} width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" stroke="rgb(255 255 255 / 0.07)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="400" height="500" fill={`url(#${id})`} />
      <circle cx={ring ? 320 : 90} cy="120" r="150" fill="none" stroke="rgb(255 255 255 / 0.16)" strokeWidth="1.2" />
      <circle cx={ring ? 320 : 90} cy="120" r="92" fill="none" stroke={hot} strokeWidth="26" opacity="0.92" />
      <circle cx={ring ? 120 : 330} cy="300" r="7" fill={hot} />
      <path d="M0 330H400" stroke="rgb(255 255 255 / 0.1)" />
      <text x="18" y="318" fontSize="190" fontWeight="800" fill="none" stroke="rgb(255 255 255 / 0.32)" strokeWidth="1.6" letterSpacing="-6">
        {mark}
      </text>
    </svg>
  );
}

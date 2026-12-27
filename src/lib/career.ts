import type { IconKey } from '../config';

export interface Experience {
  period: string;
  title: string;
  detail?: string;
  href?: string;
  icon?: IconKey;
  track?: 'above' | 'below';
}

function month(value: string, now: Date) {
  if (/^(现在|至今|now|present)$/i.test(value)) return now.getUTCFullYear() * 12 + now.getUTCMonth();
  const match = /^(\d{4})(?:[.\/-](0?[1-9]|1[0-2]))?$/.exec(value);
  return match ? +match[1] * 12 + +(match[2] || 1) - 1 : NaN;
}

// Free-form journals keep their original order and copy. Only draw an axis
// when all entries have dates and the main track has at least one interval.
export function careerLayout(entries: Experience[], now = new Date()) {
  const dated = entries.map(item => {
    const parts = item.period.trim().split(/\s*(?:[–—~～]|至(?!今)|-(?=\s*(?:\d{4}|现在|至今|now|present)))\s*/i);
    const start = month(parts[0], now);
    const end = parts.length > 2 ? NaN : month(parts[1] ?? parts[0], now);
    return { ...item, start, end, from: parts[0], to: parts[1] };
  }).sort((a, b) => a.start - b.start);
  if (dated.some(item => !(item.end >= item.start))) return;
  const main = dated.filter(item => !item.track);
  if (!main.length || main.some(item => item.end === item.start)) return;
  const origin = dated[0].start;
  const last = dated.reduce((a, b) => a.end > b.end ? a : b);
  const position = (value: number) => 100 * (value - origin) / (last.end - origin);
  const ticks = [
    { label: dated[0].from, x: 0 },
    ...main.filter(item => item.start !== origin).map(item => ({ label: item.from, x: position(item.start) })),
    { label: last.to ?? last.from, x: 100 },
  ];

  for (const tick of ticks) {
    const year = tick.label.slice(0, 4);
    if (/^\d{4}/.test(year) && ticks.filter(t => t.label.startsWith(year)).length === 1) tick.label = year;
  }

  // Leave room for the labels on each track. Crowded charts scroll inside the card.
  let minWidth = 0;
  function track(entries: typeof dated, palette: string[]) {
    return entries.map((entry, i) => {
      const x = position(entry.start);
      const end = position(entry.end);
      const next = entries[i + 1];
      const left = i ? (position(entries[i - 1].end) + x) / 2 : 0;
      const right = next ? (end + position(next.start)) / 2 : 100;
      const space = Math.max(1, right - left);
      minWidth = Math.max(minWidth, 100 * Math.min(12, 1.55 + entry.title.length) / space);
      return { ...entry, x, width: end - x, left, space, joinsNext: next?.start === entry.end, color: palette[i % palette.length] };
    });
  }
  // Overlapping intervals need separate tracks to remain readable.
  for (const lane of [undefined, 'above', 'below']) {
    const row = dated.filter(item => item.track === lane);
    if (row.some((item, i) => i && (item.start < row[i - 1].end || item.start === row[i - 1].start))) return;
  }
  const phases = track(main, ['#287bfa', '#ef463c', '#0a9986', '#8059df']);
  const above = track(dated.filter(item => item.track === 'above'), ['#00afcd', '#374ee7']);
  const below = track(dated.filter(item => item.track === 'below'), ['#5864f5', '#a34fa4']);
  return { phases, above, below, ticks, minWidth };
}

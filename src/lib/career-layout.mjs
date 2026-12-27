function month(value, now) {
  if (/^(现在|至今|now|present)$/i.test(value)) return now.getUTCFullYear() * 12 + now.getUTCMonth();
  const match = /^(\d{4})(?:[.\/-](0?[1-9]|1[0-2]))?$/.exec(value);
  return match ? +match[1] * 12 + +(match[2] || 1) - 1 : NaN;
}

// Also used in the local settings panel. Keep date parsing and preview identical.
export function parsePeriod(period, now = new Date()) {
  const parts = period.trim().split(/\s*(?:[–—~～]|至(?!今)|-(?=\s*(?:\d{4}|现在|至今|now|present)))\s*/i);
  const start = month(parts[0], now);
  const end = parts.length > 2 ? NaN : month(parts[1] ?? parts[0], now);
  return { start, end, from: parts[0], to: parts[1] };
}

/**
 * @param {import('./career').Experience[]} entries
 * @param {Date} [now]
 * @param {(hint: string) => void} [explain]
 */
export function careerLayout(entries, now = new Date(), explain = () => {}) {
  const dated = entries.map(item => ({ ...item, ...parsePeriod(item.period, now) })).sort((a, b) => a.start - b.start);
  const invalid = dated.find(item => !(item.end >= item.start));
  if (invalid) {
    explain(invalid.end < invalid.start ? '结束时间早于开始时间，请调整月份。' : '有自由填写或未填完整的时间，按手记顺序展示。');
    return;
  }
  const main = dated.filter(item => !item.track);
  if (!main.length || main.some(item => item.end === item.start)) {
    explain('主轴至少需要一段起止时间。单个时间点可以放到上方或下方。');
    return;
  }
  for (const lane of [undefined, 'above', 'below']) {
    const row = dated.filter(item => item.track === lane);
    const i = row.findIndex((item, i) => i > 0 && (item.start < row[i - 1].end || item.start === row[i - 1].start));
    if (i !== -1) {
      explain('“' + row[i - 1].title + '”与“' + row[i].title + '”时间重叠，可以把其中一段移到另一行。');
      return;
    }
  }
  const origin = dated[0].start;
  const last = dated.reduce((a, b) => a.end > b.end ? a : b);
  const position = (value) => 100 * (value - origin) / (last.end - origin);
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
  /** @param {typeof dated} entries @param {string[]} palette */
  function track(entries, palette) {
    return entries.map((entry, i) => {
      const x = position(entry.start);
      const end = position(entry.end);
      const next = entries[i + 1];
      const left = i ? (position(entries[i - 1].end) + x) / 2 : 0;
      const right = next ? (end + position(next.start)) / 2 : 100;
      const space = Math.max(1, right - left);
      minWidth = Math.max(minWidth, 100 * Math.min(12, 1.55 + entry.title.length) / space);
      const color = entry.color && /^#[0-9a-f]{6}$/i.test(entry.color) ? entry.color : palette[i % palette.length];
      return { ...entry, x, width: end - x, left, space, joinsNext: next?.start === entry.end, color };
    });
  }
  const phases = track(main, ['#287bfa', '#ef463c', '#0a9986', '#8059df']);
  const above = track(dated.filter(item => item.track === 'above'), ['#00afcd', '#374ee7']);
  const below = track(dated.filter(item => item.track === 'below'), ['#5864f5', '#a34fa4']);
  return { phases, above, below, ticks, minWidth };
}

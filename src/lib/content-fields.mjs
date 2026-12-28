// Check the original calendar day before Date can roll 30 February into March.
/** @param {unknown} value */
export function validContentDate(value) {
  if (value instanceof Date) return Number.isFinite(value.valueOf());
  if (typeof value !== 'string') return false;
  const date = value.trim();
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[Tt ])/u.exec(date);
  if (!match || !Number.isFinite(Date.parse(date))) return false;
  const [, year, month, day] = match;
  const calendar = year + '-' + month.padStart(2, '0') + '-' + day.padStart(2, '0');
  return new Date(calendar).toISOString().slice(0, 10) === calendar;
}

/** @param {string[]} tags */
export function uniqueTags(tags) {
  return [...new Set(tags.map(tag => tag.trim()).filter(Boolean))];
}

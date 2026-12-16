/** The household was written against 12 Dec 2026. Keep every date the same distance from today. */
const BASE = Date.parse('2026-12-12');
const DAY = 86_400_000;
export const indiaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
export const shiftDays = () => Math.round((Date.parse(indiaToday()) - BASE) / DAY);

/** Moves "15 Dec", "20 December 2026" and "20 दिसंबर" inside a sentence. */
export function shiftDates(text: string, days = shiftDays()): string {
  const f = (d: string, o: Intl.DateTimeFormatOptions, loc = 'en-GB') =>
    new Intl.DateTimeFormat(loc, { timeZone: 'UTC', day: 'numeric', ...o }).format(Date.parse(`2026-12-${d.padStart(2, '0')}`) + days * DAY);
  return text
    .replace(/\b(\d{1,2}) (December|Dec)( 2026)?\b/g, (_, d, m, y) => f(d, { month: m === 'Dec' ? 'short' : 'long', ...(y ? { year: 'numeric' } : {}) }))
    .replace(/(\d{1,2}) दिसंबर/g, (_, d) => f(d, { month: 'long' }, 'hi-IN'));
}

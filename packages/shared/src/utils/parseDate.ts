import { GB } from 'chrono-node/en';

/**
 * The day someone typed, in almost any format: "27 Dec 2026", "Dec 27 2026", "27/12/2026",
 * "12/27/2026", "2026-12-27", "tomorrow". Where a date reads both ways, such as 5/6/2026, the day
 * comes first. Null when the text isn't exactly one day: an impossible date, a whole month, a
 * range, a time, or a date among other words.
 */
export function parseDate(text: string): Date | null {
  const typed = text.trim();
  const [found, ...others] = GB.parse(typed);
  if (!found || others.length || found.text !== typed || found.end) return null;
  const { start } = found;
  const namesDay = start.isCertain('day') || start.isCertain('weekday');
  return namesDay && !start.isCertain('hour') ? start.date() : null;
}

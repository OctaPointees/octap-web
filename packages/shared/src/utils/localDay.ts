/**
 * A moment's day in the browser's time zone, as `YYYY-MM-DD`: what a `DateField` takes as `min`, so
 * `min={localDay()}` keeps past days out of the calendar.
 */
export function localDay(at: Date | number = Date.now()): string {
  const date = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

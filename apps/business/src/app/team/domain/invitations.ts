/**
 * How often the invitations are read again, `elapsed` ms after an email was first seen sending:
 * every 5 s for a minute, every 30 s until five minutes, then no more (the page shows it on the next
 * visit). Core's retries run for hours, so polling all that time would be waste.
 */
export function emailPollInterval(elapsed: number): number | false {
  if (elapsed < 60_000) return 5_000;
  if (elapsed < 5 * 60_000) return 30_000;
  return false;
}

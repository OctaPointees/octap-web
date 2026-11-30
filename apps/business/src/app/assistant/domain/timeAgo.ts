import { formatDistanceToNow } from 'date-fns';

/** "just now" under a minute, then "2 minutes ago" and so on. */
export function timeAgo(at: number, now: number) {
  return now - at < 60_000 ? 'just now' : formatDistanceToNow(at, { addSuffix: true });
}

import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';

/**
 * The current time, moved on every 30 seconds, so "2 minutes ago" stays right while the panel is
 * open. One clock for the whole conversation rather than one per message.
 */
export function useNow(live: boolean) {
  // Read when the panel mounts; the first tick after opening brings it up to date.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [live]);
  return now;
}

/** "just now" under a minute, then "2 minutes ago" and so on. */
export function timeAgo(at: number, now: number) {
  return now - at < 60_000 ? 'just now' : formatDistanceToNow(at, { addSuffix: true });
}

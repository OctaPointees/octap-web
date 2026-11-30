import { useEffect, useState } from 'react';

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

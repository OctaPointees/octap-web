import { formatDistanceToNow } from 'date-fns';
import { dateFnsLocale, t } from '@octap/shared/i18n';

/** "just now" under a minute, then "2 minutes ago" and so on, in the chosen language. */
export function timeAgo(at: number, now: number) {
  return now - at < 60_000
    ? t('assistant.timeAgo.justNow')
    : formatDistanceToNow(at, {
        addSuffix: true,
        locale: dateFnsLocale(),
      });
}

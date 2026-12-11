import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { currentLanguage, t } from '@octap/shared/i18n';

/** "just now" under a minute, then "2 minutes ago" and so on, in the chosen language. */
export function timeAgo(at: number, now: number) {
  return now - at < 60_000
    ? t('assistant.timeAgo.justNow')
    : formatDistanceToNow(at, {
        addSuffix: true,
        ...(currentLanguage() === 'vi' && { locale: vi }),
      });
}

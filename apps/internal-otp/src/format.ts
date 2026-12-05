import type { TestMessageStatus } from '@octap/internal-sdk';

export const STATUS: Record<TestMessageStatus, { label: string; tone: string; hint: string }> = {
  WAITING: { label: 'Waiting', tone: 'badge-info', hint: 'Can still be used' },
  USED: { label: 'Used', tone: 'badge-success', hint: 'Checked once, the right code' },
  EXPIRED: { label: 'Expired', tone: 'badge-ghost', hint: 'Its 5 minutes are over' },
  REPLACED: {
    label: 'Replaced',
    tone: 'badge-ghost',
    hint: 'A newer code was sent to the same destination',
  },
  LOCKED: { label: 'Locked', tone: 'badge-error', hint: '5 wrong tries' },
};

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** "14:02:09", with the day when it isn't today. */
export function fmtSent(iso: string, now = Date.now()): string {
  const at = new Date(iso);
  const today = new Date(now).toDateString() === at.toDateString();
  return today ? timeFormat.format(at) : `${dayFormat.format(at)}, ${timeFormat.format(at)}`;
}

/** "4:12 left", or null once it's past. */
export function fmtLeft(iso: string, now = Date.now()): string | null {
  const ms = Date.parse(iso) - now;
  if (ms <= 0) return null;
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} left`;
}

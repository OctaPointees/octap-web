import type { TestMessage, TestMessageStatus } from '@octap/internal-sdk';
import { dateFormat, t } from '@octap/shared/i18n';

export const STATUS: Record<TestMessageStatus, { label: string; tone: string; hint: string }> = {
  WAITING: {
    get label() {
      return t('common.format.waiting');
    },

    tone: 'badge-info',
    get hint() {
      return t('common.format.canStillBeUsed');
    },
  },
  USED: {
    get label() {
      return t('common.format.used');
    },

    tone: 'badge-success',
    get hint() {
      return t('common.format.checkedOnceTheRightCode');
    },
  },
  EXPIRED: {
    get label() {
      return t('common.format.expired');
    },

    tone: 'badge-ghost',
    get hint() {
      return t('common.format.its5MinutesAreOver');
    },
  },
  REPLACED: {
    get label() {
      return t('common.format.replaced');
    },

    tone: 'badge-ghost',
    get hint() {
      return t('common.format.aNewerCodeWasSentTo');
    },
  },
  LOCKED: {
    get label() {
      return t('common.format.locked');
    },

    tone: 'badge-error',
    get hint() {
      return t('common.format.fiveWrongTries');
    },
  },
};

/** What each code was sent for, as a short label. */
export function purposeLabel(purpose: TestMessage['purpose']): string {
  switch (purpose) {
    case 'PHONE_VERIFY':
      return t('common.format.purposePhoneVerify');
    case 'CONSOLE_PHONE_VERIFY':
      return t('common.format.purposeConsolePhoneVerify');
    case 'SENSITIVE_CHANGE':
      return t('common.format.purposeSensitiveChange');
    case 'TEST':
      return t('common.format.purposeTest');
  }
}

const timeFormat = () =>
  dateFormat({
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
const dayFormat = () => dateFormat({ day: 'numeric', month: 'short' });

/** "14:02:09", with the day when it isn't today. */
export function fmtSent(iso: string, now = Date.now()): string {
  const at = new Date(iso);
  const today = new Date(now).toDateString() === at.toDateString();
  return today ? timeFormat().format(at) : `${dayFormat().format(at)}, ${timeFormat().format(at)}`;
}

/** "4:12 left", or null once it's past. */
export function fmtLeft(iso: string, now = Date.now()): string | null {
  const ms = Date.parse(iso) - now;
  if (ms <= 0) return null;
  const seconds = Math.ceil(ms / 1000);
  return t('common.format.left', {
    time: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  });
}

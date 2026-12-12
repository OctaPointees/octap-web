import { t } from '@octap/shared/i18n';
/**
 * The page the user has open, as the assistant is told, so "why did this drop?" needs no metric and no
 * dates. Core takes these pages only. No imports, so `node --test` can check it.
 */
export const PAGE_LABELS: Record<string, string> = {
  get dashboard() {
    return t('assistant.openPage.dashboard');
  },
  get insights() {
    return t('assistant.openPage.insights');
  },
  get vouchers() {
    return t('assistant.openPage.vouchers');
  },
  get campaigns() {
    return t('assistant.openPage.campaigns');
  },
  get members() {
    return t('assistant.openPage.members');
  },
  get transactions() {
    return t('assistant.openPage.transactions');
  },

  get 'api-keys'() {
    return t('assistant.openPage.apiKeys');
  },
  get webhooks() {
    return t('assistant.openPage.webhooks');
  },
  get team() {
    return t('assistant.openPage.team');
  },
  get settings() {
    return t('assistant.openPage.settings');
  },
};

export interface OpenPage {
  name: string;
  /** What it shows, such as its period or filters. Never what someone typed: that may be personal. */
  showing?: string;
}

/** The page under `/organizations/:slug`, sub-pages included: `insights`, or `dashboard` for none. */
export const pageOf = (pathname: string): string => pathname.split('/')[3] || 'dashboard';

/** Core's limit. */
export const MAX_SHOWING_CHARS = 300;

/** What to send for a page, or undefined for one Core doesn't know. */
export function openPage(name: string, showing: string | null): OpenPage | undefined {
  if (!Object.hasOwn(PAGE_LABELS, name)) return undefined;
  const line = showing?.trim().replace(/\s+/g, ' ').slice(0, MAX_SHOWING_CHARS);
  return line ? { name, showing: line } : { name };
}

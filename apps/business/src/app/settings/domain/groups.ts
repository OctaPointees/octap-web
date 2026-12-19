import { t } from '@octap/shared/i18n';
/**
 * The settings pages, one per group, in the order the settings menu lists them. `path` is the
 * route under `settings` (empty: `settings` itself).
 */
export const SETTINGS_GROUPS = [
  {
    path: '',
    get label() {
      return t('settings.groups.general');
    },
    get description() {
      return t('settings.groups.howTheOrganizationAppearsInOctap');
    },
  },
  {
    path: 'identity',
    get label() {
      return t('settings.groups.legalIdentity');
    },
    get description() {
      return t('settings.groups.whoTheOrganizationIsLegallyOctap');
    },
  },
] as const;

export type SettingsGroup = Exclude<(typeof SETTINGS_GROUPS)[number]['path'], ''>;

/**
 * Where the old one-page settings' section links (`settings#loyalty-program`) lead now: pages of
 * their own in the sidebar since 2026-12-20, under the organization. A section that shares its page
 * keeps its hash, so the page still scrolls to it.
 */
export const MOVED_SECTION_HASHES: Record<string, string> = {
  '#loyalty-program': 'program',
  '#sign-in-origins': 'sign-in',
  '#refund-policy': 'vouchers/settings#refund-policy',
};

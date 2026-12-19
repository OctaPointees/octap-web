import { t } from '@octap/shared/i18n';
/**
 * The sections of the one Settings page, with their titles and descriptions (the page had a tab per
 * group until 2026-12-20). `path` names the section.
 */
export const SETTINGS_SECTIONS = [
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

export type SettingsSectionName = Exclude<(typeof SETTINGS_SECTIONS)[number]['path'], ''>;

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

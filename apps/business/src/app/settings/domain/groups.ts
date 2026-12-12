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
  {
    path: 'program',
    get label() {
      return t('settings.groups.loyaltyProgram');
    },
    get description() {
      return t('settings.groups.howMembersEarnPointsHowLong');
    },
  },
  {
    path: 'membership',
    get label() {
      return t('settings.groups.membership');
    },
    get description() {
      return t('settings.groups.levelsForYourMembersSuchAs');
    },
  },
  {
    path: 'vouchers',
    get label() {
      return t('settings.groups.vouchers');
    },
    get description() {
      return t('settings.groups.whoApprovesVouchersBeforeMembersCan');
    },
  },
  {
    path: 'sign-in',
    get label() {
      return t('settings.groups.customerSignIn');
    },
    get description() {
      return t('settings.groups.theSitesWhereYourCustomersCan');
    },
  },
] as const;

export type SettingsGroup = Exclude<(typeof SETTINGS_GROUPS)[number]['path'], ''>;

/**
 * Where the old one-page settings' section links (`settings#loyalty-program`) lead now. A section
 * that shares its page with others keeps its hash, so the page still scrolls to it.
 */
export const LEGACY_SECTION_HASHES: Record<string, string> = {
  '#loyalty-program': 'program',
  '#refund-policy': 'vouchers#refund-policy',
  '#sign-in-origins': 'sign-in',
};

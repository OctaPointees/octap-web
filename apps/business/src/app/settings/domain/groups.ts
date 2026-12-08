/**
 * The settings pages, one per group, in the order the settings menu lists them. `path` is the
 * route under `settings` (empty: `settings` itself).
 */
export const SETTINGS_GROUPS = [
  {
    path: '',
    label: 'General',
    description: 'How the organization appears in OctaP: its name and slug.',
  },
  {
    path: 'identity',
    label: 'Legal identity',
    description: 'Who the organization is legally. A System Admin approves every change.',
  },
  {
    path: 'program',
    label: 'Loyalty program',
    description:
      'How members earn points, how long points last and how many OctaP can issue. A System Admin reviews the set-up and a higher budget cap; top-ups within the cap, earn-rate changes and a lower cap apply without review.',
  },
  {
    path: 'membership',
    label: 'Membership',
    description:
      'Levels for your customers, such as Silver and Gold: who runs them, and how customers move up and down.',
  },
  {
    path: 'vouchers',
    label: 'Vouchers',
    description:
      'Who approves vouchers before members can claim them, and when claims can be refunded.',
  },
  {
    path: 'sign-in',
    label: 'Customer sign-in',
    description:
      'The sites where your customers can sign in with OctaP, such as your online store.',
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

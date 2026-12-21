import { useOrganization } from '@/app/organization/hooks/useOrganization';
import type { OrganizationPage } from '@/app/organization/utils';
import { t } from '@octap/shared/i18n';

/**
 * Which side of the work a page or the dashboard leans to. It follows the role and is no longer a
 * user choice: the Owner gets the business dashboard, a Developer the developer one. The sidebar is
 * the same for everyone (see `NAV_GROUPS`).
 */
export type Focus = 'business' | 'developer';

/** The view that suits the signed-in person's role: business for Owners, developer otherwise. */
export function useFocus(): Focus {
  const { owner } = useOrganization();
  return owner ? 'business' : 'developer';
}

/**
 * The sidebar, one menu for every role, in fixed groups. An empty string is the dashboard. Each
 * page keeps its place whoever is signed in; only `OWNER_PAGES` drop out for a Developer.
 */
export const NAV_GROUPS: Array<{
  /** The group's name in code; `label` is the name on screen, in the page's language. */
  id: 'home' | 'program' | 'build' | 'organization';
  label?: string;
  pages: Array<OrganizationPage | ''>;
}> = [
  { id: 'home', pages: ['', 'chat'] },
  {
    id: 'program',
    get label() {
      return t('workspace.focus.runProgram');
    },

    pages: [
      'program',
      'insights',
      'members',
      'membership',
      'transactions',
      'disputes',
      'vouchers',
      'campaigns',
    ],
  },
  {
    id: 'build',
    get label() {
      return t('workspace.focus.build');
    },

    pages: ['api-keys', 'webhooks', 'sign-in', 'request-log', 'mcp-apps'],
  },
  {
    id: 'organization',
    get label() {
      return t('workspace.focus.organization');
    },

    pages: ['team', 'notifications', 'audit', 'billing', 'settings'],
  },
];

/** Pages only the Owner can open, left out of everyone else's menu. */
// Audit is not one: a Business Developer reads the whole history, but not the sealed days.
export const OWNER_PAGES: ReadonlySet<OrganizationPage | ''> = new Set(['team']);

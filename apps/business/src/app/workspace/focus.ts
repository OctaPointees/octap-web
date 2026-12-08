import { useOrganization } from '@/app/organization/hooks/useOrganization';
import type { OrganizationPage } from '@/app/organization/utils';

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
export const NAV_GROUPS: Array<{ label?: string; pages: Array<OrganizationPage | ''> }> = [
  { pages: ['', 'chat'] },
  {
    label: 'Run program',
    pages: ['insights', 'members', 'transactions', 'vouchers', 'campaigns', 'membership'],
  },
  { label: 'Build', pages: ['api-keys', 'webhooks', 'request-log', 'mcp-apps'] },
  { label: 'Organization', pages: ['team', 'audit', 'settings', 'billing'] },
];

/** Pages only the Owner can open, left out of everyone else's menu. */
export const OWNER_PAGES: ReadonlySet<OrganizationPage | ''> = new Set(['team', 'audit']);

import { t as translate } from '@octap/shared/i18n';
/**
 * Connected MCP apps (OCT-401): the MCP hosts signed in as the user, from Core's
 * `GET /v1/console/mcp/connections` (OCT-305). Plain functions with no imports but types, so
 * `node --test` can check them.
 */

/** One host signed in as the user, for one organization (Core's `McpConnection`). */
export interface McpConnection {
  id: string;
  /** As the host registered it, such as "Claude Code". Chosen by the host: shown as plain text. */
  clientName: string;
  organization: { id: string; name: string };
  persona: 'BUSINESS_OWNER' | 'BUSINESS_DEVELOPER';
  canMakeChanges: boolean;
  signedInAt: string;
  expiresAt: string;
}

/** One live connection in the organization, whoever signed in (Core's `McpTeamConnection`, OCT-437). */
export interface McpTeamConnection extends Omit<McpConnection, 'organization'> {
  user: { id: string; label: string | null };
}

/** One person's own MCP access in the organization, on top of its settings (Core's `McpPersonAccess`). */
export type McpPersonAccess = 'ALLOWED' | 'READ_ONLY' | 'BLOCKED';

/** Someone who could use MCP here, with their own access (Core's `McpPerson`, OCT-437). */
export interface McpPerson {
  user: { id: string; label: string };
  persona: McpConnection['persona'];
  access: McpPersonAccess;
  connections: number;
}

/** The choices an Owner has for one person, in order. */
export const PERSON_ACCESS_OPTIONS: { value: McpPersonAccess; label: string }[] = [
  { value: 'ALLOWED', label: 'Allowed' },
  { value: 'READ_ONLY', label: 'Read only' },
  { value: 'BLOCKED', label: 'Blocked' },
];

export const personAccessLabel = (access: McpPersonAccess) =>
  PERSON_ACCESS_OPTIONS.find((option) => option.value === access)!.label;

/**
 * What a person can do through MCP: the stricter of the organization's settings and their own
 * access, the same rule Core applies.
 */
export function effectiveAccess(
  settings: { enabled: boolean; writesEnabled: boolean } | undefined,
  access: McpPersonAccess,
): 'Can make changes' | 'Read only' | 'No MCP' {
  if (!settings?.enabled || access === 'BLOCKED') return 'No MCP';
  return settings.writesEnabled && access === 'ALLOWED' ? 'Can make changes' : 'Read only';
}

/** What changing one person's access does, for the confirmation. `null` needs no confirmation. */
export function personAccessChangeSummary(person: McpPerson, to: McpPersonAccess) {
  const open =
    person.connections === 1
      ? 'Their 1 open connection'
      : `Their ${person.connections} open connections`;
  if (to === 'BLOCKED')
    return `${person.connections ? `${open} ${person.connections === 1 ? 'is' : 'are'} signed out now, and they` : 'They'} can't sign an AI app in to this organization until you allow them again. They keep using the dashboard as before.`;
  if (to === 'READ_ONLY')
    return 'Their AI apps can still read, but can no longer make changes, from their next request.';
  return null;
}

/** Why MCP doesn't work for the signed-in person, if it doesn't: their own access. */
export function yourAccessNotice(access: McpPersonAccess | undefined) {
  if (access === 'BLOCKED')
    return 'An Owner blocked you from using MCP in this organization. You can still use the dashboard.';
  if (access === 'READ_ONLY')
    return 'An Owner made your MCP access read only: your AI apps can’t make changes here.';
  return null;
}

/** Whose connection it is, in words. */
export const personLabel = (connection: Pick<McpTeamConnection, 'user'>) =>
  connection.user.label ?? 'A removed user';

/** What turning MCP settings off does, for the confirmation. */
export function settingsChangeSummary(change: { enabled?: boolean; writesEnabled?: boolean }) {
  if (change.enabled === false)
    return 'Every MCP connection to this organization is signed out now, and nobody can sign in until you turn MCP back on.';
  if (change.writesEnabled === false)
    return 'Every MCP connection becomes read-only on its next request, including those allowed to make changes.';
  return null;
}

/** The connections still signed in at `now`, newest sign-in first. */
export function liveConnections<T extends Pick<McpConnection, 'signedInAt' | 'expiresAt'>>(
  connections: T[],
  now: number,
): T[] {
  return connections
    .filter((connection) => Date.parse(connection.expiresAt) > now)
    .sort((a, b) => Date.parse(b.signedInAt) - Date.parse(a.signedInAt));
}

/**
 * When the list should be read again: as the first live connection expires, so it leaves the page
 * on time. `null` when nothing is live.
 */
export function nextExpiry(connections: Pick<McpConnection, 'expiresAt'>[], now: number) {
  const times = connections.map((c) => Date.parse(c.expiresAt)).filter((t) => t > now);
  return times.length ? Math.min(...times) : null;
}

/** The role a connection acts with in its organization. */
export const roleLabel = (persona: McpConnection['persona']) =>
  persona === 'BUSINESS_OWNER'
    ? translate('mcp-apps.connections.owner')
    : translate('mcp-apps.connections.developer');

/** What a connection may do. */
export const accessLabel = (connection: Pick<McpConnection, 'canMakeChanges'>) =>
  connection.canMakeChanges
    ? translate('mcp-apps.connections.canMakeChanges')
    : translate('mcp-apps.connections.readOnly');

/** The title of the dialog that signs one host out. */
export const signOutTitle = (connection: Pick<McpConnection, 'clientName' | 'organization'>) =>
  translate('mcp-apps.connections.signOutAppFromOrg', {
    app: connection.clientName.trim() || translate('mcp-apps.connections.thisApp'),
    org: connection.organization.name,
  });

/** What "Sign out all" does, in words. */
export const signOutAllSummary = (count: number) =>
  count === 1
    ? translate('mcp-apps.connections.theConnectedAppStopsWorkingOn')
    : translate('mcp-apps.connections.allCountConnectedAppsStopWorking', {
        count: count,
      });

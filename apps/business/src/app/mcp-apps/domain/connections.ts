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

/** The command that connects Claude Code to OctaP's MCP server, for the empty state. */
export const CONNECT_COMMAND = 'claude mcp add --transport http octap https://mcp.octap.biz/mcp';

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

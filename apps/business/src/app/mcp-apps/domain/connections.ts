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

/** One live connection in the organization, whoever signed in (Core's `McpTeamConnection`, OCT-437). */
export interface McpTeamConnection extends Omit<McpConnection, 'organization'> {
  user: { id: string; label: string | null };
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
  persona === 'BUSINESS_OWNER' ? 'Owner' : 'Developer';

/** What a connection may do. */
export const accessLabel = (connection: Pick<McpConnection, 'canMakeChanges'>) =>
  connection.canMakeChanges ? 'Can make changes' : 'Read only';

/** The title of the dialog that signs one host out. */
export const signOutTitle = (connection: Pick<McpConnection, 'clientName' | 'organization'>) =>
  `Sign out ${connection.clientName.trim() || 'this app'} from ${connection.organization.name}?`;

/** What "Sign out all" does, in words. */
export const signOutAllSummary = (count: number) =>
  count === 1
    ? 'The connected app stops working on its next request'
    : `All ${count} connected apps stop working on their next request`;

/**
 * An organization's audit log, as both portals read it: its Owner on the console, a System Admin
 * on the platform. Labels and pure rules; no React.
 */
import type { AuditActorRef, AuditActorType } from '@octap/internal-sdk';

export const ACTOR_TYPE_LABELS: Record<AuditActorType, string> = {
  USER: 'User',
  CREDENTIAL: 'API key',
  // A customer acting for themselves through the member portal.
  MEMBER: 'Member',
  SYSTEM: 'System',
};

/**
 * Who acted, in words: the user's name or email, the key's name, the member, or the platform itself.
 */
export function actorLabel(actor: AuditActorRef): string {
  if (actor.type === 'SYSTEM') return 'OctaP (system)';
  if (actor.label) return actor.label;
  const id = actor.id ? ` ${actor.id.slice(0, 8)}` : '';
  if (actor.type === 'CREDENTIAL') return `API key${id}`;
  return actor.type === 'MEMBER' ? `Member${id}` : `Removed user${id}`;
}

/**
 * The action families to filter by. Core takes an exact action or a prefix ending in `.`, so each
 * family covers every action that starts with it.
 */
export const ACTION_FILTERS = [
  { value: '', label: 'Every action' },
  { value: 'change_request.', label: 'Change requests' },
  { value: 'program.', label: 'Program' },
  { value: 'budget.', label: 'Budget' },
  { value: 'credits.', label: 'Points' },
  { value: 'voucher.', label: 'Vouchers' },
  { value: 'campaign.', label: 'Campaigns' },
  { value: 'member.', label: 'Members' },
  { value: 'membership.', label: 'Membership levels' },
  { value: 'staff.', label: 'Team' },
  { value: 'invitation.', label: 'Invitations' },
  { value: 'api_key.', label: 'API keys' },
  { value: 'webhook_endpoint.', label: 'Webhooks' },
  { value: 'webhook_delivery.', label: 'Webhook replays' },
  { value: 'organization.', label: 'Organization' },
  { value: 'mcp.', label: 'AI apps (MCP)' },
  { value: 'platform.', label: 'OctaP reads' },
] as const;

/**
 * An action filter as Core takes it: exact, or a prefix ending in `.`. A bare word such as
 * `voucher` becomes the prefix `voucher.`.
 */
export function actionParam(value: string): string | undefined {
  const action = value.trim();
  if (!action) return undefined;
  return action.includes('.') ? action : `${action}.`;
}

/** The platform's own actions: decisions on the organization, and OctaP reading its logs. */
export const isPlatformAction = (action: string) =>
  action.startsWith('change_request.') || action.startsWith('platform.');

/** The action's family, which picks its badge tone. */
export function actionTone(action: string): string {
  if (action.endsWith('.failed') || action.endsWith('.rejected') || action.includes('revoked'))
    return 'badge-error';
  if (action.startsWith('platform.')) return 'badge-info';
  if (action.startsWith('change_request.')) return 'badge-secondary';
  return 'badge-ghost';
}

/** The target as "type id", shortening long ids. */
export function targetLabel(target: { type: string; id: string | null }): string {
  if (!target.id) return target.type;
  const id = target.id.length > 16 ? `${target.id.slice(0, 8)}…` : target.id;
  return `${target.type} ${id}`;
}

/** One line per change: the field, and its value as short text. */
export function changeLines(changes: Record<string, unknown> | null): [string, string][] {
  if (!changes) return [];
  return Object.entries(changes).map(([key, value]) => [key, changeValue(value)]);
}

function changeValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (
    typeof value === 'object' &&
    !Array.isArray(value) &&
    'from' in value &&
    'to' in value &&
    Object.keys(value).length === 2
  ) {
    return `${changeValue(value.from)} → ${changeValue(value.to)}`;
  }
  return JSON.stringify(value);
}

/** The things an action is done to, in words, for the ones people open a history of. */
export const TARGET_TYPE_LABELS: Record<string, string> = {
  voucher: 'Voucher',
  member: 'Member',
  api_key: 'API key',
  webhook_endpoint: 'Webhook endpoint',
  campaign: 'Campaign',
  voucher_ownership: "Member's voucher",
  webhook_delivery: 'Webhook delivery',
  export: 'Export',
  export_job: 'Export',
  license: 'Plan',
  payment_transfer: 'Payment',
  refund_policy: 'Refund policy',
  sandbox: 'Sandbox',
  invitation: 'Invitation',
  organization: 'Organization',
  change_request: 'Change request',
  organization_membership: 'Team member',
  mcp_tool_call: 'AI app call',
  mcp_connection: 'AI app connection',
};

/** "Voucher 3f2a1b9c…", or the raw type when it has no label. */
export function targetName(target: { type: string; id: string | null }): string {
  return targetLabel({ type: TARGET_TYPE_LABELS[target.type] ?? target.type, id: target.id });
}

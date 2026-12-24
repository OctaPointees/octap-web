/**
 * An organization's audit log, as both portals read it: its Owner on the console, a System Admin
 * on the platform. Labels and pure rules; no React.
 */
import type { AuditActorRef, AuditActorType } from '@octap/internal-sdk';
import { numberFormat, t } from '../i18n';

export const ACTOR_TYPE_LABELS: Record<AuditActorType, string> = {
  get USER() {
    return t('audit-log.model.user');
  },
  get CREDENTIAL() {
    return t('audit-log.model.apiKey');
  },
  get MEMBER() {
    return t('audit-log.model.member');
  },
  get SYSTEM() {
    return t('audit-log.model.system');
  },
};

/**
 * Who acted, in words: the user's name or email, the key's name, the member, or the platform itself.
 */
export function actorLabel(actor: AuditActorRef): string {
  if (actor.type === 'SYSTEM') return t('audit-log.model.octapSystem');
  if (actor.label) return actor.label;
  const id = actor.id ? ` ${actor.id.slice(0, 8)}` : '';
  if (actor.type === 'CREDENTIAL')
    return t('audit-log.model.apiKeyId', {
      id: id,
    });
  return actor.type === 'MEMBER'
    ? t('audit-log.model.memberId', { id })
    : t('audit-log.model.removedUserId', {
        id: id,
      });
}

/**
 * The action families to filter by. Core takes an exact action or a prefix ending in `.`, so each
 * family covers every action that starts with it.
 */
export const ACTION_FILTERS = [
  {
    value: '',
    get label() {
      return t('audit-log.model.everyAction');
    },
  },
  {
    value: 'change_request.',
    get label() {
      return t('audit-log.model.changeRequests');
    },
  },
  {
    value: 'program.',
    get label() {
      return t('audit-log.model.program');
    },
  },
  {
    value: 'budget.',
    get label() {
      return t('audit-log.model.budget');
    },
  },
  {
    value: 'credits.',
    get label() {
      return t('audit-log.model.points');
    },
  },
  {
    value: 'voucher.',
    get label() {
      return t('audit-log.model.vouchers');
    },
  },
  {
    value: 'campaign.',
    get label() {
      return t('audit-log.model.campaigns');
    },
  },
  {
    value: 'member.',
    get label() {
      return t('audit-log.model.members');
    },
  },
  {
    value: 'membership.',
    get label() {
      return t('audit-log.model.membershipLevels');
    },
  },
  {
    value: 'staff.',
    get label() {
      return t('audit-log.model.team');
    },
  },
  {
    value: 'invitation.',
    get label() {
      return t('audit-log.model.invitations');
    },
  },
  {
    value: 'api_key.',
    get label() {
      return t('audit-log.model.apiKeys');
    },
  },
  {
    value: 'webhook_endpoint.',
    get label() {
      return t('audit-log.model.webhooks');
    },
  },
  {
    value: 'webhook_delivery.',
    get label() {
      return t('audit-log.model.webhookReplays');
    },
  },
  {
    value: 'organization.',
    get label() {
      return t('audit-log.model.organization');
    },
  },
  {
    value: 'mcp.',
    get label() {
      return t('audit-log.model.aiAppsMcp');
    },
  },
  {
    value: 'platform.',
    get label() {
      return t('audit-log.model.octapReads');
    },
  },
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

/**
 * What an action did, in words: "Voucher activated" for `voucher.activated`. The thing comes from
 * the action's family, the verb from the words Core uses most; an action this build doesn't know
 * reads as its own words ("Webhook endpoint secret rotated"), never as the raw code.
 */
export function actionLabel(action: string): string {
  const dot = action.indexOf('.');
  if (dot < 0) return sentence(action);
  const family = action.slice(0, dot);
  const rest = action.slice(dot + 1);
  const subject = ACTION_SUBJECTS[family]?.() ?? sentence(family);
  const verb = ACTION_VERBS[rest]?.() ?? words(rest);
  return t('audit-log.model.actionLine', { subject, verb });
}

/** `webhook_endpoint` → "Webhook endpoint"; `POINTS_EARNED` → "Points earned". */
function sentence(text: string): string {
  const spaced = words(text);
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** `secret_rotated`, `use.accepted` or `budgetCap` as lower-case words. */
function words(text: string): string {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[._]+/g, ' ')
    .trim()
    .toLowerCase();
}

const ACTION_SUBJECTS: Record<string, () => string> = {
  voucher: () => t('audit-log.model.voucher'),
  credits: () => t('audit-log.model.points'),
  campaign: () => t('audit-log.model.campaign'),
  member: () => t('audit-log.model.member'),
  membership: () => t('audit-log.model.membershipLevels'),
  staff: () => t('audit-log.model.teamMember'),
  invitation: () => t('audit-log.model.invitation'),
  api_key: () => t('audit-log.model.apiKey'),
  webhook_endpoint: () => t('audit-log.model.webhookEndpoint'),
  webhook_delivery: () => t('audit-log.model.webhookDelivery'),
  organization: () => t('audit-log.model.organization'),
  program: () => t('audit-log.model.program'),
  budget: () => t('audit-log.model.budget'),
  change_request: () => t('audit-log.model.changeRequest'),
  license: () => t('audit-log.model.plan'),
  export: () => t('audit-log.model.export'),
  refund_policy: () => t('audit-log.model.refundPolicy'),
  sandbox: () => t('audit-log.model.sandbox'),
  platform: () => 'OctaP',
  mcp: () => t('audit-log.model.aiApp'),
  evidence_drive: () => t('audit-log.model.evidenceDrive'),
};

const ACTION_VERBS: Record<string, () => string> = {
  created: () => t('audit-log.model.verbCreated'),
  updated: () => t('audit-log.model.verbUpdated'),
  activated: () => t('audit-log.model.verbActivated'),
  archived: () => t('audit-log.model.verbArchived'),
  approved: () => t('audit-log.model.verbApproved'),
  rejected: () => t('audit-log.model.verbRejected'),
  submitted: () => t('audit-log.model.verbSubmitted'),
  returned: () => t('audit-log.model.verbReturned'),
  paused: () => t('audit-log.model.verbPaused'),
  resumed: () => t('audit-log.model.verbResumed'),
  ended: () => t('audit-log.model.verbEnded'),
  issued: () => t('audit-log.model.verbIssued'),
  revoked: () => t('audit-log.model.verbRevoked'),
  registered: () => t('audit-log.model.verbRegistered'),
  earned: () => t('audit-log.model.verbEarned'),
  reversed: () => t('audit-log.model.verbReversed'),
  granted: () => t('audit-log.model.verbGranted'),
  given: () => t('audit-log.model.verbGiven'),
  sent: () => t('audit-log.model.verbSent'),
  tested: () => t('audit-log.model.verbTested'),
  replayed: () => t('audit-log.model.verbReplayed'),
  secret_rotated: () => t('audit-log.model.verbSecretRotated'),
  settings_updated: () => t('audit-log.model.verbSettingsUpdated'),
  accepted: () => t('audit-log.model.verbAccepted'),
  published: () => t('audit-log.model.verbPublished'),
  renamed: () => t('audit-log.model.verbRenamed'),
  topped_up: () => t('audit-log.model.verbToppedUp'),
  tool_call_made: () => t('audit-log.model.verbToolUsed'),
  connected: () => t('audit-log.model.verbConnected'),
  disconnected: () => t('audit-log.model.verbDisconnected'),
  stopped: () => t('audit-log.model.verbStopped'),
  folder_changed: () => t('audit-log.model.verbFolderChanged'),
  url_changed: () => t('audit-log.model.verbUrlChanged'),
  deleted: () => t('audit-log.model.verbDeleted'),
  // A System Admin's reads (`platform.trace.read`, `platform.disputes.read`).
  'trace.read': () => t('audit-log.model.verbTraceRead'),
  'disputes.read': () => t('audit-log.model.verbDisputesRead'),
};

/**
 * One line per change: the field in words, and its value as short text. A code such as `ACTIVE`
 * reads "Active", numbers are grouped.
 */
export function changeLines(changes: Record<string, unknown> | null): [string, string][] {
  if (!changes) return [];
  return Object.entries(changes).map(([key, value]) => [
    sentence(key),
    changeValue(value, STATE_FIELD.test(key)),
  ]);
}

/**
 * Fields whose values are Core's codes (`ACTIVE`, `PROVISION_PROGRAM`), which read as words. Any
 * other value is kept as written: a voucher code such as `WELCOME10` stays `WELCOME10`.
 */
const STATE_FIELD = /(status|state|stage|type|kind|role|persona)$/i;

function changeValue(value: unknown, code = false): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string')
    return code && /^[A-Z][A-Z0-9_]+$/.test(value) ? sentence(value) : value;
  if (typeof value === 'number') return numberFormat().format(value);
  if (typeof value === 'boolean') return String(value);
  if (
    typeof value === 'object' &&
    !Array.isArray(value) &&
    'from' in value &&
    'to' in value &&
    Object.keys(value).length === 2
  ) {
    return `${changeValue(value.from, code)} → ${changeValue(value.to, code)}`;
  }
  return JSON.stringify(value);
}

/** The things an action is done to, in words, for the ones people open a history of. */
export const TARGET_TYPE_LABELS: Record<string, string> = {
  get voucher() {
    return t('audit-log.model.voucher');
  },
  get member() {
    return t('audit-log.model.member');
  },
  get api_key() {
    return t('audit-log.model.apiKey');
  },
  get webhook_endpoint() {
    return t('audit-log.model.webhookEndpoint');
  },
  get campaign() {
    return t('audit-log.model.campaign');
  },
  get voucher_ownership() {
    return t('audit-log.model.membersVoucher');
  },
  get webhook_delivery() {
    return t('audit-log.model.webhookDelivery');
  },
  get export() {
    return t('audit-log.model.export');
  },
  get export_job() {
    return t('audit-log.model.export');
  },
  get license() {
    return t('audit-log.model.plan');
  },
  get payment_transfer() {
    return t('audit-log.model.payment');
  },
  get refund_policy() {
    return t('audit-log.model.refundPolicy');
  },
  get sandbox() {
    return t('audit-log.model.sandbox');
  },
  get invitation() {
    return t('audit-log.model.invitation');
  },
  get organization() {
    return t('audit-log.model.organization');
  },
  get change_request() {
    return t('audit-log.model.changeRequest');
  },
  get organization_membership() {
    return t('audit-log.model.teamMember');
  },
  get mcp_tool_call() {
    return t('audit-log.model.aiAppCall');
  },
  get mcp_connection() {
    return t('audit-log.model.aiAppConnection');
  },
};

/** "Voucher 3f2a1b9c…", or the raw type when it has no label. */
export function targetName(target: { type: string; id: string | null }): string {
  return targetLabel({ type: TARGET_TYPE_LABELS[target.type] ?? target.type, id: target.id });
}

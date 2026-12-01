/**
 * In-app notifications (OCT-395), the part both portals share: what a notification or open item
 * says, which category it belongs to, and how a list is grouped by day. Core (OCT-30) decides
 * what notifies, for whom and how urgently; this file only puts it into words.
 *
 * Plain functions with no React and no relative imports, so `node --test` can check them.
 */
import {
  NOTIFICATION_GROUP_WINDOW_MINUTES,
  NOTIFICATION_UNREAD_CAP,
  notificationRuleOf,
  type GovernanceRequestType,
  type Notification,
  type NotificationSeverity,
  type OpenItem,
  type OpenItemKind,
} from '@octap/contracts';

export type { Notification, NotificationSeverity, OpenItem, OpenItemKind };

/* ------------------------------------------------------------- Categories */

export type NotificationCategory = 'vouchers' | 'credits' | 'billing' | 'program' | 'requests';

export const CATEGORIES: { value: NotificationCategory; label: string }[] = [
  { value: 'vouchers', label: 'Vouchers' },
  { value: 'credits', label: 'Credits' },
  { value: 'billing', label: 'Billing' },
  { value: 'program', label: 'Program' },
  { value: 'requests', label: 'Requests' },
];

/**
 * The categories a person can get. Core sends a Business Developer no billing, budget, program or
 * request notifications, so the filter doesn't offer them either.
 */
export function categoriesFor(viewer: 'owner' | 'developer' | 'platform') {
  return viewer === 'developer'
    ? CATEGORIES.filter((c) => c.value === 'vouchers' || c.value === 'credits')
    : CATEGORIES;
}

/** The category of an event type, or `null` for one this build doesn't know. */
export function categoryOf(type: string): NotificationCategory | null {
  if (type.startsWith('voucher.')) return 'vouchers';
  if (type.startsWith('credits.')) return 'credits';
  if (type.startsWith('license.')) return 'billing';
  if (type.startsWith('program.') || type.startsWith('budget.')) return 'program';
  if (type === 'organization.change_request.decided') return 'requests';
  return null;
}

export const SEVERITIES: { value: NotificationSeverity; label: string }[] = [
  { value: 'ACTION', label: 'Needs action' },
  { value: 'WARNING', label: 'Warnings' },
  { value: 'INFO', label: 'Info' },
];

/** What the sidebar narrows the list to. Empty means any. */
export interface NotificationFilter {
  severities: NotificationSeverity[];
  categories: NotificationCategory[];
}

export const NO_FILTER: NotificationFilter = { severities: [], categories: [] };

/**
 * The notifications to show: the ones this build can put into words (`titleOf`), narrowed by the
 * sidebar's filter.
 */
export function visibleNotifications<T extends Pick<Notification, 'type' | 'data' | 'severity'>>(
  items: T[],
  filter: NotificationFilter = NO_FILTER,
) {
  return items.filter((item) => {
    const category = categoryOf(item.type);
    if (!category || titleOf(item) === null) return false;
    if (filter.severities.length && !filter.severities.includes(item.severity)) return false;
    return !filter.categories.length || filter.categories.includes(category);
  });
}

/* ------------------------------------------------------------------ Copy */

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const number = (value: unknown) => (typeof value === 'number' ? value : 0);
const vnd = (value: number) => `${new Intl.NumberFormat('en-US').format(value)} VND`;
const points = (value: number) => new Intl.NumberFormat('en-US').format(value);
const quoted = (value: unknown) => `"${text(value) || 'A voucher'}"`;
const withReason = (lead: string, reason: unknown) =>
  text(reason) ? `${lead}: ${text(reason)}` : lead;

const REQUEST_LABELS: Record<GovernanceRequestType, string> = {
  UPDATE_PROFILE: 'Profile update',
  TRANSFER_OWNERSHIP: 'Ownership transfer',
  DEACTIVATE: 'Deactivation',
  BUDGET_TOP_UP: 'Budget top-up',
  SUSPEND: 'Suspension',
  REINSTATE: 'Reinstatement',
  UPDATE_IDENTITY: 'Identity update',
  UPDATE_EARN_RATE: 'Earn rate change',
  PROVISION_PROGRAM: 'Program set-up',
};

/** A readable name for a change request's type. */
export const requestLabel = (type: unknown) =>
  REQUEST_LABELS[type as GovernanceRequestType] ?? 'Change';

/**
 * What a notification says, from its latest event's payload. `null` for a type this build doesn't
 * know (a newer Core): the list skips it rather than show it raw.
 */
export function titleOf(notification: Pick<Notification, 'type' | 'data'>): string | null {
  const data = notification.data;
  switch (notification.type) {
    case 'voucher.submitted':
      return `${quoted(data.title)} is waiting for your approval`;
    case 'voucher.returned':
      return data.outcome === 'WITHDRAWN'
        ? `${quoted(data.title)} was withdrawn from approval`
        : withReason(`${quoted(data.title)} was returned`, data.reason);
    case 'voucher.publish.failed':
      return `${quoted(data.title)} couldn't be published`;
    case 'voucher.activated':
      return `${quoted(data.title)} is live`;
    case 'voucher.expired':
      return `${quoted(data.title)} has expired`;
    case 'voucher.archived':
      return `${quoted(data.title)} was archived`;
    case 'credits.earn.failed':
      return data.failureCode === 'BUDGET_EXHAUSTED'
        ? 'Earn failed: budget exhausted'
        : 'Earn failed: rejected';
    case 'budget.low':
      return `Issuance budget ${number(data.threshold)}% used`;
    case 'license.usage_threshold':
      return `${number(data.threshold)}% of this month's transactions used`;
    case 'license.expiry_notice': {
      const plan = text(data.planName) || 'Your plan';
      if (data.stage === 'GRACE') return `${plan} is in its grace period`;
      if (data.stage === 'EXPIRED') return `${plan} has expired`;
      const days = number(data.daysLeft);
      return `${plan} ends in ${days} ${days === 1 ? 'day' : 'days'}`;
    }
    case 'license.payment_needs_attention':
      return data.reason === 'UNDERPAID'
        ? `Transfer for ${text(data.paymentCode)} is ${vnd(number(data.expectedVnd) - number(data.receivedVnd))} short`
        : `Transfer for ${text(data.paymentCode)} needs OctaP's review`;
    case 'license.activated':
      return `${text(data.planName) || 'Your'} license activated`;
    case 'license.renewed':
      return `${text(data.planName) || 'Your'} license renewed`;
    case 'license.upgraded':
      return `${text(data.planName) || 'Your'} license upgraded`;
    case 'program.provisioned':
      return 'Your loyalty program is live';
    case 'program.provision.failed':
      return withReason('Program set-up failed', data.reason);
    case 'budget.topped_up':
      return `Budget topped up by ${points(number(data.amount))} points`;
    case 'budget.top_up.failed':
      return withReason('Top-up failed', data.reason);
    case 'program.earn_rate.changed':
      return `Earn rate is now ${number(data.earnBps) / 100}%`;
    case 'program.earn_rate.failed':
      return withReason('Earn rate change failed', data.reason);
    case 'organization.change_request.decided':
      return data.outcome === 'REJECTED'
        ? withReason(`${requestLabel(data.requestType)} request rejected`, data.reason)
        : `${requestLabel(data.requestType)} request approved`;
    default:
      return null;
  }
}

/** What an open item is waiting for, in a sentence. */
export function openItemTitle(item: OpenItem): string {
  switch (item.kind) {
    case 'voucherApproval':
      return `${quoted(item.voucherTitle)} is waiting for approval`;
    case 'voucherPublishFailed':
      return `${quoted(item.voucherTitle)} couldn't be published`;
    case 'licenseRenewal':
      return item.state === 'GRACE'
        ? `${item.planName} is in its grace period`
        : `${item.planName} has expired`;
    case 'paymentUnderpaid':
      return `Transfer for ${item.paymentCode} is ${vnd(item.expectedVnd - item.receivedVnd)} short`;
    case 'organizationApplication':
      return `${item.organizationName} applied to join OctaP`;
    case 'changeRequest':
      return `${requestLabel(item.requestType)} request is waiting for review`;
    case 'paymentTransfer':
      return item.status === 'MATCHED'
        ? `${vnd(item.owedRefundVnd)} to refund from a transfer of ${vnd(item.amountVnd)}`
        : withReason(`Transfer of ${vnd(item.amountVnd)} matches no order`, item.reason);
  }
}

/** The one button an open item has, which leads to the screen that resolves it. */
export const OPEN_ITEM_ACTIONS: Record<OpenItemKind, string> = {
  voucherApproval: 'Review',
  voucherPublishFailed: 'Fix and republish',
  licenseRenewal: 'Renew license',
  paymentUnderpaid: 'Pay the rest',
  organizationApplication: 'Review application',
  changeRequest: 'Review request',
  paymentTransfer: 'Settle transfer',
};

/** A count for a badge: "99+" past 99, and past Core's unread cap. */
export const badgeCount = (count: number) =>
  count > 99 || count >= NOTIFICATION_UNREAD_CAP ? '99+' : String(count);

/* ------------------------------------------------------------------ Time */

const DAY_MS = 24 * 60 * 60 * 1000;
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export type DayGroup = 'Today' | 'Yesterday' | 'This week' | 'Older';

/** Which day heading a moment falls under, in the viewer's time zone. */
export function dayGroupOf(iso: string, now = new Date()): DayGroup {
  const today = startOfDay(now).getTime();
  const at = new Date(iso).getTime();
  if (at >= today) return 'Today';
  if (at >= today - DAY_MS) return 'Yesterday';
  if (at >= today - 6 * DAY_MS) return 'This week';
  return 'Older';
}

/** Splits a newest-first list under day headings, keeping its order. */
export function groupByDay<T extends { lastAt: string }>(items: T[], now = new Date()) {
  const groups: { label: DayGroup; items: T[] }[] = [];
  for (const item of items) {
    const label = dayGroupOf(item.lastAt, now);
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

/** "just now", "2m", "3h", "4d", then the date. */
export function shortAgo(iso: string, now = Date.now()) {
  const diff = Math.max(0, now - new Date(iso).getTime());
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < DAY_MS) return `${Math.floor(diff / 3_600_000)}h`;
  if (diff < 7 * DAY_MS) return `${Math.floor(diff / DAY_MS)}d`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/* ------------------------------------------------------------------ Live */

/**
 * What a live event means for the console, from `NOTIFICATION_RULES`: whether it may notify (Core
 * still decides whether this person gets it) and which open items it may have changed. `null` for
 * a type this build doesn't know.
 */
export function liveEffectOf(type: string) {
  const rule = notificationRuleOf(type);
  if (!rule) return null;
  return { notifies: Boolean(rule.console), resolves: rule.resolves ?? [] };
}

/**
 * The key a toast is shown once for. A grouped type (earn failures) toasts once per group bucket,
 * so a burst shows one toast; any other type toasts every time (`null`).
 */
export function toastKeyOf(type: string, occurredAt: string): string | null {
  const rule = notificationRuleOf(type);
  if (!rule?.groupBy) return null;
  const bucket = Math.floor(
    new Date(occurredAt).getTime() / (NOTIFICATION_GROUP_WINDOW_MINUTES * 60_000),
  );
  return `${type}|${bucket}`;
}

/** The words a screen reader says for the bell. */
export const bellLabel = (unread: number, openItems: number) =>
  [
    'Notifications',
    unread > 0 && (unread >= NOTIFICATION_UNREAD_CAP ? '99+ unread' : `${unread} unread`),
    openItems > 0 && `${badgeCount(openItems)} need action`,
  ]
    .filter(Boolean)
    .join(', ');

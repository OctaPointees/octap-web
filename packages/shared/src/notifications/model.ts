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
import { featureLabel, listOf } from '@octap/shared/license';

export type { Notification, NotificationSeverity, OpenItem, OpenItemKind };

/* ------------------------------------------------------------- Categories */

export type NotificationCategory =
  'vouchers' | 'credits' | 'billing' | 'program' | 'requests' | 'webhooks' | 'announcements';

export const CATEGORIES: { value: NotificationCategory; label: string }[] = [
  { value: 'vouchers', label: 'Vouchers' },
  { value: 'credits', label: 'Credits' },
  { value: 'billing', label: 'Billing' },
  { value: 'program', label: 'Program' },
  { value: 'requests', label: 'Requests' },
  { value: 'webhooks', label: 'Webhooks' },
  { value: 'announcements', label: 'Announcements' },
];

/**
 * The categories a person can get. Core sends a Business Developer no billing, budget, program or
 * request notifications, so the filter doesn't offer them either. Webhooks are an organization's
 * own, so the platform gets none.
 */
export function categoriesFor(viewer: 'owner' | 'developer' | 'platform') {
  if (viewer === 'developer')
    return CATEGORIES.filter((c) =>
      ['vouchers', 'credits', 'webhooks', 'announcements'].includes(c.value),
    );
  return viewer === 'platform' ? CATEGORIES.filter((c) => c.value !== 'webhooks') : CATEGORIES;
}

/** The category of an event type, or `null` for one this build doesn't know. */
export function categoryOf(type: string): NotificationCategory | null {
  if (type.startsWith('voucher.')) return 'vouchers';
  if (type.startsWith('credits.')) return 'credits';
  if (type.startsWith('license.')) return 'billing';
  if (type.startsWith('program.') || type.startsWith('budget.')) return 'program';
  if (type === 'organization.change_request.decided') return 'requests';
  if (type === 'platform.announcement') return 'announcements';
  if (type.startsWith('webhook.')) return 'webhooks';
  return null;
}

export const SEVERITIES: { value: NotificationSeverity; label: string }[] = [
  { value: 'ACTION', label: 'Action' },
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
/** Money in ₫ reads the console's way everywhere: `1.470.000 ₫`. */
const vndFormat = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});
const vnd = (value: number) => vndFormat.format(value);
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
  PROGRAM_CAP_CHANGE: 'Budget cap change',
  UPDATE_POINT_VALUE: 'Point value change',
  UPDATE_POINT_EXPIRY: 'Point expiry change',
  UPDATE_NOTICE_PERIOD: 'Notice period change',
};

/** A readable name for a change request's type. */
export const requestLabel = (type: unknown) =>
  REQUEST_LABELS[type as GovernanceRequestType] ?? 'Change';

/**
 * Who reads a notification: the organization it is about, or a System Admin looking at every
 * organization, who is told what happened to them rather than what to do.
 */
export type NotificationVoice = 'organization' | 'platform';

/**
 * What a notification says, from its latest event's payload. `null` for a type this build doesn't
 * know (a newer Core): the list skips it rather than show it raw.
 */
export function titleOf(
  notification: Pick<Notification, 'type' | 'data'>,
  voice: NotificationVoice = 'organization',
): string | null {
  const data = notification.data;
  const platform = voice === 'platform';
  // As text: `platform.announcement` isn't in the published contracts' event types yet (see LOCAL_RULES).
  switch (notification.type as string) {
    case 'voucher.submitted':
      return platform
        ? `${quoted(data.title)} is waiting for an Owner's approval`
        : `${quoted(data.title)} is waiting for your approval`;
    case 'voucher.returned':
      return data.outcome === 'WITHDRAWN'
        ? `${quoted(data.title)} was withdrawn from approval`
        : `${quoted(data.title)} was returned`;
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
      const plan = text(data.planName) || (platform ? 'Their plan' : 'Your plan');
      if (data.stage === 'GRACE') return `${plan} is in its grace period`;
      if (data.stage === 'EXPIRED') return `${plan} has expired`;
      const days = number(data.daysLeft);
      const ends = `${plan} ends in ${days} ${days === 1 ? 'day' : 'days'}`;
      const lost = lostFeatures(data);
      if (lost.length === 0) return ends;
      return `${ends}: ${text(data.nextPlanName) || (platform ? 'their next plan' : 'your next plan')} doesn't include ${listOf(lost)}`;
    }
    case 'license.payment_needs_attention':
      return data.reason === 'UNDERPAID'
        ? `Transfer for ${text(data.paymentCode)} is ${vnd(number(data.expectedVnd) - number(data.receivedVnd))} short`
        : `Transfer for ${text(data.paymentCode)} needs ${platform ? 'your' : "OctaP's"} review`;
    case 'license.activated':
      return `${text(data.planName) || (platform ? 'A' : 'Your')} license activated`;
    case 'license.renewed':
      return `${text(data.planName) || (platform ? 'A' : 'Your')} license renewed`;
    case 'license.upgraded':
      return `${text(data.planName) || (platform ? 'A' : 'Your')} license upgraded`;
    case 'program.provisioned':
      return platform ? 'Loyalty program is live' : 'Your loyalty program is live';
    case 'program.provision.failed':
      return 'Program set-up failed';
    case 'budget.topped_up':
      return `Budget topped up by ${points(number(data.amount))} points`;
    case 'budget.top_up.failed':
      return 'Budget top-up failed';
    case 'program.earn_rate.changed':
      return `Earn rate is now ${number(data.earnBps) / 100}%`;
    case 'program.earn_rate.failed':
      return 'Earn rate change failed';
    case 'platform.announcement':
      return text(data.title) || 'Announcement from OctaP';
    case 'organization.change_request.decided':
      return data.outcome === 'REJECTED'
        ? `${requestLabel(data.requestType)} request rejected`
        : `${requestLabel(data.requestType)} request approved`;
    case 'webhook.endpoint.auto_disabled':
      return text(data.origin)
        ? `Webhook endpoint ${text(data.origin)} turned off`
        : 'Webhook endpoint turned off';
    default:
      return null;
  }
}

const day = (value: unknown) =>
  typeof value === 'string' && value
    ? new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'soon';
const reasonOr = (reason: unknown, fallback: string | null) => text(reason) || fallback;

/**
 * The line under a notification's title: why it happened, or what it means for this organization.
 * `null` when the title says it all.
 */
export function detailOf(
  notification: Pick<Notification, 'type' | 'data'>,
  voice: NotificationVoice = 'organization',
): string | null {
  const data = notification.data;
  const platform = voice === 'platform';
  switch (notification.type as string) {
    case 'voucher.submitted':
      return platform
        ? 'An Owner reviews it before it goes live for members.'
        : 'Review it before it goes live for members.';
    case 'voucher.returned':
      return data.outcome === 'WITHDRAWN'
        ? 'It is back to draft.'
        : reasonOr(
            data.reason,
            platform
              ? 'It is back to draft for them to edit and submit again.'
              : 'It is back to draft. Edit it and submit it again.',
          );
    case 'voucher.publish.failed':
      return platform
        ? "It didn't go live. They need to fix it and publish it again."
        : "It didn't go live. Fix it and publish it again.";
    case 'voucher.activated':
      return 'Members can receive and redeem it now.';
    case 'voucher.expired':
      return 'Members can no longer redeem it.';
    case 'credits.earn.failed':
      return data.failureCode === 'BUDGET_EXHAUSTED'
        ? platform
          ? 'Their issuance budget has no points left, so earns fail until it is topped up.'
          : 'The issuance budget has no points left. Top it up so earns go through.'
        : `${points(number(data.estimatedPoints))} points weren't issued to the member.`;
    case 'budget.low':
      return `${points(number(data.remaining))} of ${points(number(data.capacity))} points left.`;
    case 'license.usage_threshold':
      return `${points(number(data.used))} of ${points(number(data.allowed))} transactions this license month. New ones stop at 110%.`;
    case 'license.expiry_notice':
      if (data.stage === 'GRACE')
        return `New transactions stop on ${day(data.graceEndsAt)} unless ${platform ? 'they' : 'you'} renew.`;
      if (data.stage === 'EXPIRED')
        return `New earns and paid voucher claims are refused until ${platform ? 'they' : 'you'} renew.`;
      if (lostFeatures(data).length > 0)
        return platform
          ? `${text(data.nextPlanName) || 'Their next plan'} starts on ${day(data.endsAt)}. What they've set up keeps working, but new uses of these features are refused.`
          : `${text(data.nextPlanName) || 'Your next plan'} starts on ${day(data.endsAt)}. What you've set up keeps working, but new uses of these features are refused.`;
      return platform
        ? `It ends on ${day(data.endsAt)}. They need to renew to keep new transactions working.`
        : `It ends on ${day(data.endsAt)}. Renew to keep new transactions working.`;
    case 'license.payment_needs_attention':
      return data.reason === 'UNDERPAID'
        ? `Received ${vnd(number(data.receivedVnd))} of ${vnd(number(data.expectedVnd))}.`
        : platform
          ? 'Match it to an order or refund it in Billing.'
          : 'OctaP will review the transfer and get back to you.';
    case 'license.activated':
    case 'license.renewed':
    case 'license.upgraded':
      return `${number(data.termMonths)} months, until ${day(data.endsAt)}.`;
    case 'program.provisioned':
      return `Members earn ${number(data.earnBps) / 100}% back, and points last ${number(data.expiryDays)} days.`;
    case 'program.provision.failed':
    case 'budget.top_up.failed':
    case 'program.earn_rate.failed':
      return reasonOr(data.reason, null);
    case 'platform.announcement':
      return text(data.body).split('\n')[0] || null;
    case 'organization.change_request.decided':
      return data.outcome === 'REJECTED' ? reasonOr(data.reason, null) : null;
    case 'webhook.endpoint.auto_disabled': {
      const lead = platform
        ? `Its deliveries failed since ${day(data.failingSince)} with no success. They need to fix their server, turn it back on, then resend what failed.`
        : `Its deliveries failed since ${day(data.failingSince)} with no success. Fix your server, turn it back on, then resend what failed.`;
      return text(data.lastError) ? `${lead} Last error: ${text(data.lastError)}` : lead;
    }
    default:
      return null;
  }
}

/** The button on a notification's row, by what it leads to. */
export const NOTIFICATION_ACTIONS: Record<NotificationCategory, string> = {
  vouchers: 'View voucher',
  credits: 'View transactions',
  billing: 'View billing',
  program: 'Open program',
  requests: 'Open program',
  webhooks: 'Open webhooks',
  announcements: 'Read',
};

/** For a System Admin every notification leads to the organization it is about. */
export const notificationAction = (category: NotificationCategory, voice: NotificationVoice) =>
  voice === 'platform' && category !== 'announcements'
    ? 'Open organization'
    : NOTIFICATION_ACTIONS[category];

/** How many notifications each category has, for the sidebar. */
export function categoryCounts(items: Pick<Notification, 'type' | 'data' | 'severity'>[]) {
  const counts: Partial<Record<NotificationCategory, number>> = {};
  for (const item of visibleNotifications(items)) {
    const category = categoryOf(item.type);
    if (category) counts[category] = (counts[category] ?? 0) + 1;
  }
  return counts;
}

export type SeverityCounts = Record<NotificationSeverity | 'total', number>;

/** How many notifications each severity has, and in all, for the sidebar. */
export function severityCounts(
  items: Pick<Notification, 'type' | 'data' | 'severity'>[],
): SeverityCounts {
  const counts: SeverityCounts = { total: 0, ACTION: 0, WARNING: 0, INFO: 0 };
  for (const item of visibleNotifications(items)) {
    counts.total += 1;
    counts[item.severity] += 1;
  }
  return counts;
}

/** What an open item is waiting for, in a sentence. */
export function openItemTitle(item: OpenItem, voice: NotificationVoice = 'organization'): string {
  const platform = voice === 'platform';
  switch (item.kind) {
    case 'voucherApproval':
      return `${quoted(item.voucherTitle)} is waiting for approval`;
    case 'voucherPublishFailed':
      return `${quoted(item.voucherTitle)} couldn't be published`;
    case 'campaignApproval':
      return platform
        ? `${quoted(item.campaignName)} is waiting for the organization to activate it`
        : `${quoted(item.campaignName)} is waiting for you to activate it`;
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
  campaignApproval: 'Review campaign',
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

/** `shortAgo` as a phrase: "4d ago", but "just now" and dates as they are. */
export function agoLabel(iso: string, now = Date.now()) {
  const short = shortAgo(iso, now);
  return /^\d+[mhd]$/.test(short) ? `${short} ago` : short;
}

/* ------------------------------------------------------------------ Live */

/**
 * Rules for event types Core sends that the published `@octap/contracts` doesn't have yet: the same
 * as Core's `NOTIFICATION_RULES` entry, trimmed to what the console uses. Remove an entry once a
 * release carries it.
 */
const LOCAL_RULES: Record<string, { console: true; groupBy?: string; resolves?: OpenItemKind[] }> =
  {
    // OCT-396: a System Admin's announcement, for every member.
    'platform.announcement': { console: true },
  };

const ruleOf = (type: string) => notificationRuleOf(type) ?? LOCAL_RULES[type] ?? null;

/**
 * What a live event means for the console, from `NOTIFICATION_RULES`: whether it may notify (Core
 * still decides whether this person gets it) and which open items it may have changed. `null` for
 * a type this build doesn't know.
 */
export function liveEffectOf(type: string) {
  const rule = ruleOf(type);
  if (!rule) return null;
  return { notifies: Boolean(rule.console), resolves: rule.resolves ?? [] };
}

/**
 * The key a toast is shown once for. A grouped type (earn failures) toasts once per group bucket,
 * so a burst shows one toast; any other type toasts every time (`null`).
 */
export function toastKeyOf(type: string, occurredAt: string): string | null {
  const rule = ruleOf(type);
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

/* --------------------------------------------------------- Announcements */

/** What an announcement notification (OCT-396) says in full, or `null` for any other type. */
export function announcementOf(notification: Pick<Notification, 'type' | 'data'>) {
  if ((notification.type as string) !== 'platform.announcement') return null;
  const data = notification.data;
  const link = text(data.link);
  return {
    title: text(data.title) || 'Announcement from OctaP',
    body: text(data.body) || null,
    // Core only accepts https links; checked again here so nothing else becomes a link.
    link: /^https:\/\//i.test(link) ? link : null,
  };
}

/** Core's limits for an announcement (OCT-396). */
export const ANNOUNCEMENT_LIMITS = { title: 120, body: 1000, organizations: 500 } as const;

export interface AnnouncementDraft {
  title: string;
  body: string;
  link: string;
  severity: 'INFO' | 'WARNING';
  /** `'ALL'`: every active organization. */
  target: 'ALL' | string[];
}

/** What's wrong with a draft, by field, before it's sent. Empty when it can go. */
export function announcementProblems(draft: AnnouncementDraft) {
  const problems: Partial<Record<'title' | 'body' | 'link' | 'target', string>> = {};
  const title = draft.title.trim();
  if (!title) problems.title = 'Give it a title';
  else if (title.length > ANNOUNCEMENT_LIMITS.title)
    problems.title = `At most ${ANNOUNCEMENT_LIMITS.title} characters`;
  if (draft.body.trim().length > ANNOUNCEMENT_LIMITS.body)
    problems.body = `At most ${ANNOUNCEMENT_LIMITS.body} characters`;
  const link = draft.link.trim();
  if (link) {
    let url: URL | null = null;
    try {
      url = new URL(link);
    } catch {
      url = null;
    }
    if (!url || url.protocol !== 'https:') problems.link = 'Use a full https:// link';
  }
  if (draft.target !== 'ALL') {
    if (!draft.target.length) problems.target = 'Pick at least one organization, or send to all';
    else if (draft.target.length > ANNOUNCEMENT_LIMITS.organizations)
      problems.target = `At most ${ANNOUNCEMENT_LIMITS.organizations}; send to all organizations instead`;
  }
  return problems;
}

/** The body Core takes for a draft (`POST /v1/platform/announcements`). */
export function announcementRequest(draft: AnnouncementDraft) {
  return {
    title: draft.title.trim(),
    body: draft.body.trim() || null,
    link: draft.link.trim() || null,
    severity: draft.severity,
    ...(draft.target === 'ALL' ? { allOrganizations: true } : { organizationIds: draft.target }),
  };
}

/** A console row for a draft, as members will see it: for the form's preview. */
export function announcementPreview(draft: AnnouncementDraft, now: string): Notification {
  return {
    id: 'preview',
    sequence: 0,
    type: 'platform.announcement' as Notification['type'],
    severity: draft.severity,
    organizationId: 'preview',
    count: 1,
    firstAt: now,
    lastAt: now,
    data: {
      title: draft.title.trim(),
      body: draft.body.trim() || null,
      link: draft.link.trim() || null,
    },
    unread: true,
  };
}

/** The labels of the features a renewal drops (`license.expiry_notice`'s `featuresLost`), if any. */
function lostFeatures(data: Record<string, unknown>): string[] {
  return Array.isArray(data.featuresLost)
    ? data.featuresLost.filter((f): f is string => typeof f === 'string').map(featureLabel)
    : [];
}

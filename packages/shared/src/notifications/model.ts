/**
 * In-app notifications, the part both portals share: what a notification or open item
 * says, which category it belongs to, and how a list is grouped by day. Core decides
 * what notifies, for whom and how urgently; this file only puts it into words.
 *
 * Plain functions with no React, so `node --test` can check them.
 */
import {
  NOTIFICATION_GROUP_WINDOW_MINUTES,
  NOTIFICATION_UNREAD_CAP,
  notificationRuleOf,
  type GovernanceRequestType,
  type Notification,
  type NotificationSeverity,
  type OpenItem as ContractOpenItem,
  type OpenItemKind as ContractOpenItemKind,
} from '@octap/contracts';
import { featureLabel, listOf } from '@octap/shared/license';
import { dateFormat, fmt, numberFormat, t } from '../i18n';

/**
 * A member's dispute nobody answered yet (Core `memberDispute`), newer than the `@octap/contracts`
 * this app is built with: declared here until it is bumped. It stays until the dispute is answered.
 */
export interface MemberDisputeOpenItem {
  kind: 'memberDispute';
  id: string;
  organizationId: string;
  createdAt: string;
  disputeKind: string;
  memberName: string | null;
}
export type OpenItem = ContractOpenItem | MemberDisputeOpenItem;
export type OpenItemKind = ContractOpenItemKind | 'memberDispute';

export type { Notification, NotificationSeverity };

/* ------------------------------------------------------------- Categories */

export type NotificationCategory =
  'vouchers' | 'credits' | 'billing' | 'program' | 'requests' | 'webhooks' | 'announcements';

export const CATEGORIES: { value: NotificationCategory; label: string }[] = [
  {
    value: 'vouchers',
    get label() {
      return t('notifications.model.vouchers');
    },
  },
  {
    value: 'credits',
    get label() {
      return t('notifications.model.credits');
    },
  },
  {
    value: 'billing',
    get label() {
      return t('notifications.model.billing');
    },
  },
  {
    value: 'program',
    get label() {
      return t('notifications.model.program');
    },
  },
  {
    value: 'requests',
    get label() {
      return t('notifications.model.requests');
    },
  },
  {
    value: 'webhooks',
    get label() {
      return t('notifications.model.webhooks');
    },
  },
  {
    value: 'announcements',
    get label() {
      return t('notifications.model.announcements');
    },
  },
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
  if (type.startsWith('credits.') || type === 'activity.unrecognised') return 'credits';
  if (type.startsWith('license.')) return 'billing';
  if (type.startsWith('program.') || type.startsWith('budget.')) return 'program';
  if (type === 'organization.change_request.decided') return 'requests';
  // News from OctaP for the whole team, Business Developers too, like an announcement.
  if (type.startsWith('organization.suspen') || type === 'organization.reinstated')
    return 'announcements';
  if (type === 'platform.announcement') return 'announcements';
  if (type.startsWith('webhook.')) return 'webhooks';
  return null;
}

export const SEVERITIES: { value: NotificationSeverity; label: string }[] = [
  {
    value: 'ACTION',
    get label() {
      return t('notifications.model.action');
    },
  },
  {
    value: 'WARNING',
    get label() {
      return t('notifications.model.warnings');
    },
  },
  {
    value: 'INFO',
    get label() {
      return t('notifications.model.info');
    },
  },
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
const vnd = fmt.vnd;
const points = (value: number) => numberFormat().format(value);
const quoted = (value: unknown) => `"${text(value) || t('notifications.model.aVoucher')}"`;
const withReason = (lead: string, reason: unknown) =>
  text(reason) ? `${lead}: ${text(reason)}` : lead;

const REQUEST_LABELS: Record<GovernanceRequestType, string> = {
  get UPDATE_PROFILE() {
    return t('notifications.model.profileUpdate');
  },
  get TRANSFER_OWNERSHIP() {
    return t('notifications.model.ownershipTransfer');
  },
  get DEACTIVATE() {
    return t('notifications.model.deactivation');
  },
  get BUDGET_TOP_UP() {
    return t('notifications.model.budgetTopUp');
  },
  get SUSPEND() {
    return t('notifications.model.suspension');
  },
  get REINSTATE() {
    return t('notifications.model.reinstatement');
  },
  get UPDATE_IDENTITY() {
    return t('notifications.model.identityUpdate');
  },
  get UPDATE_EARN_RATE() {
    return t('notifications.model.earnRateChange');
  },
  get PROVISION_PROGRAM() {
    return t('notifications.model.programSetUp');
  },
  get PROGRAM_CAP_CHANGE() {
    return t('notifications.model.budgetCapChange');
  },
  get UPDATE_POINT_VALUE() {
    return t('notifications.model.pointValueChange');
  },
  get UPDATE_POINT_EXPIRY() {
    return t('notifications.model.pointExpiryChange');
  },
  get UPDATE_NOTICE_PERIOD() {
    return t('notifications.model.noticePeriodChange');
  },
};

/** A readable name for a change request's type. */
export const requestLabel = (type: unknown) =>
  REQUEST_LABELS[type as GovernanceRequestType] ?? t('notifications.model.change');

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
      return t(`notifications.model.titleIsWaitingForYourApproval${platform ? 'Platform' : ''}`, {
        title: quoted(data.title),
      });
    case 'voucher.returned':
      return data.outcome === 'WITHDRAWN'
        ? t('notifications.model.titleWasWithdrawnFromApproval', {
            title: quoted(data.title),
          })
        : t('notifications.model.titleWasReturned', {
            title: quoted(data.title),
          });
    case 'voucher.publish.failed':
      return t('notifications.model.titleCouldntBePublished', {
        title: quoted(data.title),
      });
    case 'voucher.activated':
      return t('notifications.model.titleIsLive', {
        title: quoted(data.title),
      });
    case 'voucher.expired':
      return t('notifications.model.titleHasExpired', {
        title: quoted(data.title),
      });
    case 'voucher.archived':
      return t('notifications.model.titleWasArchived', {
        title: quoted(data.title),
      });
    case 'activity.unrecognised':
      if (data.kind === 'CLAIM') return t('notifications.model.voucherClaimedOutsideOctap');
      if (data.kind === 'USE') return t('notifications.model.voucherUsedOutsideOctap');
      return t('notifications.model.pointsSpentOutsideOctap', {
        value: points(Math.abs(number(data.pointsAmount))),
      });
    case 'credits.earn.failed':
      return data.failureCode === 'BUDGET_EXHAUSTED'
        ? t('notifications.model.earnFailedBudgetExhausted')
        : data.failureCode === 'CANCELLED'
          ? t('notifications.model.earnCancelledWhileWaiting')
          : t('notifications.model.earnFailedRejected');
    case 'credits.earn.awaiting_budget':
      return t('notifications.model.earnAwaitingBudget');
    case 'budget.low':
      return data.trigger === 'DAYS_LEFT'
        ? t('notifications.model.budgetLastsAboutDays', { days: number(data.daysLeft) })
        : t('notifications.model.issuanceBudgetThresholdUsed', {
            threshold: number(data.threshold),
          });
    case 'budget.issuance_unusual':
      return data.trigger === 'NO_EARNS'
        ? t('notifications.model.noEarnsForHours', { hours: number(data.threshold) })
        : t('notifications.model.pointsIssuedTodayAboveLimit', {
            value: points(number(data.points)),
          });
    case 'license.usage_threshold':
      // The AI assistant's monthly tokens have their own limit since 2026-12-20.
      return data.limit === 'assistantTokensMonthly'
        ? t('notifications.model.thresholdOfThisMonthsAiTokensUsed', {
            threshold: number(data.threshold),
          })
        : t('notifications.model.thresholdOfThisMonthsTransactionsUsed', {
            threshold: number(data.threshold),
          });
    case 'license.expiry_notice': {
      // Each sentence whole, with or without the plan's name, so a translation reads naturally.
      const plan = text(data.planName);
      const named = plan ? 'named' : platform ? 'theirs' : 'yours';
      if (data.stage === 'GRACE') return t(`notifications.model.planGrace.${named}`, { plan });
      if (data.stage === 'EXPIRED') return t(`notifications.model.planExpired.${named}`, { plan });
      const days = number(data.daysLeft);
      const ends = t(`notifications.model.planEndsIn.${named}`, { plan, count: days });
      const lost = lostFeatures(data);
      if (lost.length === 0) return ends;
      const next = text(data.nextPlanName);
      return t(
        `notifications.model.nextPlanLacks.${next ? 'named' : platform ? 'theirs' : 'yours'}`,
        {
          ends,
          next,
          lost: listOf(lost),
        },
      );
    }
    case 'license.payment_needs_attention':
      return data.reason === 'UNDERPAID'
        ? t('notifications.model.transferForPaymentcodeIsValueShort', {
            paymentCode: text(data.paymentCode),
            value: vnd(number(data.expectedVnd) - number(data.receivedVnd)),
          })
        : t(
            `notifications.model.transferForPaymentcodeNeedsOctapsReview${platform ? 'Platform' : ''}`,
            {
              paymentCode: text(data.paymentCode),
            },
          );
    case 'license.activated':
      return text(data.planName)
        ? t('notifications.model.licenseActivated.named', { plan: text(data.planName) })
        : t(`notifications.model.licenseActivated.${platform ? 'theirs' : 'yours'}`);
    case 'license.renewed':
      return text(data.planName)
        ? t('notifications.model.licenseRenewed.named', { plan: text(data.planName) })
        : t(`notifications.model.licenseRenewed.${platform ? 'theirs' : 'yours'}`);
    case 'license.upgraded':
      return text(data.planName)
        ? t('notifications.model.licenseUpgraded.named', { plan: text(data.planName) })
        : t(`notifications.model.licenseUpgraded.${platform ? 'theirs' : 'yours'}`);
    case 'program.provisioned':
      return t(`notifications.model.yourLoyaltyProgramIsLive${platform ? 'Platform' : ''}`);
    case 'program.provision.failed':
      return t('notifications.model.programSetUpFailed');
    case 'budget.topped_up':
      return t('notifications.model.budgetToppedUpByValuePoints', {
        value: points(number(data.amount)),
      });
    case 'budget.top_up.failed':
      return t('notifications.model.budgetTopUpFailed');
    case 'program.earn_rate.changed':
      return t('notifications.model.earnRateIsNowValue', {
        value: number(data.earnBps) / 100,
      });
    case 'program.earn_rate.failed':
      return t('notifications.model.earnRateChangeFailed');
    case 'organization.suspension_scheduled':
      return t('notifications.model.suspensionScheduled', { date: day(data.effectiveAt) });
    case 'organization.suspended':
      return t('notifications.model.suspended');
    case 'organization.suspension_cancelled':
      return t('notifications.model.suspensionCancelled');
    case 'organization.reinstated':
      return t('notifications.model.reinstated');
    case 'organization.closure_scheduled':
      return t('notifications.model.closureScheduled', { date: day(data.closesAt) });
    case 'organization.closure_cancelled':
      return t('notifications.model.closureCancelled');
    case 'organization.closed':
      return t('notifications.model.organizationClosed');
    case 'platform.announcement':
      return text(data.title) || t('notifications.model.announcementFromOctap');
    case 'organization.change_request.decided':
      return data.outcome === 'REJECTED'
        ? t('notifications.model.requesttypeRequestRejected', {
            requestType: requestLabel(data.requestType),
          })
        : t('notifications.model.requesttypeRequestApproved', {
            requestType: requestLabel(data.requestType),
          });
    case 'webhook.endpoint.auto_disabled':
      return text(data.origin)
        ? t('notifications.model.webhookEndpointOriginTurnedOff', {
            origin: text(data.origin),
          })
        : t('notifications.model.webhookEndpointTurnedOff');
    default:
      return null;
  }
}

const day = (value: unknown) =>
  typeof value === 'string' && value
    ? dateFormat({
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(value))
    : t('notifications.model.soon');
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
      return t(`notifications.model.reviewItBeforeItGoesLive${platform ? 'Platform' : ''}`);
    case 'voucher.returned':
      return data.outcome === 'WITHDRAWN'
        ? t('notifications.model.itIsBackToDraft')
        : reasonOr(
            data.reason,
            t(`notifications.model.itIsBackToDraftEdit${platform ? 'Platform' : ''}`),
          );
    case 'voucher.publish.failed':
      return t(`notifications.model.itDidntGoLiveFixIt${platform ? 'Platform' : ''}`);
    case 'voucher.activated':
      return t('notifications.model.membersCanReceiveAndRedeemIt');
    case 'voucher.expired':
      return t('notifications.model.membersCanNoLongerRedeemIt');
    case 'activity.unrecognised':
      if (data.kind === 'CLAIM') return t('notifications.model.unrecognisedClaimDetail');
      if (data.kind === 'USE') return t('notifications.model.unrecognisedUseDetail');
      return t('notifications.model.unrecognisedSpendDetail');
    case 'credits.earn.failed':
      return data.failureCode === 'BUDGET_EXHAUSTED'
        ? t(`notifications.model.theIssuanceBudgetHasNoPoints${platform ? 'Platform' : ''}`)
        : t('notifications.model.valuePointsWerentIssuedToThe', {
            value: points(number(data.estimatedPoints)),
          });
    case 'credits.earn.awaiting_budget':
      return t('notifications.model.earnAwaitingBudgetDetail', {
        value: points(number(data.estimatedPoints)),
      });
    case 'budget.low':
      return number(data.awaitingEarns) > 0
        ? t('notifications.model.valueOfValue2PointsLeftWaiting', {
            value: points(number(data.remaining)),
            value2: points(number(data.capacity)),
            waiting: points(number(data.awaitingPoints)),
          })
        : t('notifications.model.valueOfValue2PointsLeft', {
            value: points(number(data.remaining)),
            value2: points(number(data.capacity)),
          });
    case 'budget.issuance_unusual':
      return data.trigger === 'NO_EARNS'
        ? t('notifications.model.noEarnsForHoursDetail')
        : t('notifications.model.pointsIssuedTodayAboveLimitDetail', {
            value: points(number(data.threshold)),
          });
    case 'license.usage_threshold':
      return t(
        data.limit === 'assistantTokensMonthly'
          ? 'notifications.model.valueOfValue2AiTokensThisLicense'
          : 'notifications.model.valueOfValue2TransactionsThisLicense',
        { value: points(number(data.used)), value2: points(number(data.allowed)) },
      );
    case 'license.expiry_notice':
      if (data.stage === 'GRACE')
        return t(
          `notifications.model.newTransactionsStopOnGraceendsatUnless${platform ? 'Platform' : ''}`,
          {
            graceEndsAt: day(data.graceEndsAt),
          },
        );
      if (data.stage === 'EXPIRED')
        return t(`notifications.model.newEarnsAndPaidVoucherClaims${platform ? 'Platform' : ''}`);
      if (lostFeatures(data).length > 0)
        return text(data.nextPlanName)
          ? t(`notifications.model.nextPlanStarts.named${platform ? 'Platform' : ''}`, {
              next: text(data.nextPlanName),
              endsAt: day(data.endsAt),
            })
          : t(`notifications.model.nextPlanStarts.${platform ? 'theirs' : 'yours'}`, {
              endsAt: day(data.endsAt),
            });
      return t(`notifications.model.itEndsOnEndsatRenewTo${platform ? 'Platform' : ''}`, {
        endsAt: day(data.endsAt),
      });
    case 'license.payment_needs_attention':
      return data.reason === 'UNDERPAID'
        ? t('notifications.model.receivedValueOfValue2', {
            value: vnd(number(data.receivedVnd)),
            value2: vnd(number(data.expectedVnd)),
          })
        : t(`notifications.model.octapWillReviewTheTransferAnd${platform ? 'Platform' : ''}`);
    case 'license.activated':
    case 'license.renewed':
    case 'license.upgraded':
      return t('notifications.model.termmonthsMonthsUntilEndsat', {
        termMonths: number(data.termMonths),
        endsAt: day(data.endsAt),
      });
    case 'program.provisioned': {
      // Core sends months, or days for an older program; neither means points never expire.
      const value = number(data.earnBps) / 100;
      if (typeof data.expiryMonths === 'number')
        return t('notifications.model.membersEarnValueBackPointsLastMonths', {
          value,
          count: data.expiryMonths,
        });
      if (typeof data.expiryDays === 'number')
        return t('notifications.model.membersEarnValueBackAndPoints', {
          value,
          expiryDays: data.expiryDays,
        });
      return t('notifications.model.membersEarnValueBackPointsNeverExpire', { value });
    }
    case 'program.provision.failed':
    case 'budget.top_up.failed':
    case 'program.earn_rate.failed':
      return reasonOr(data.reason, null);
    case 'organization.suspension_scheduled':
    case 'organization.suspended': {
      const notice = text(data.notice);
      const contact = text(data.contactEmail)
        ? t('notifications.model.suspensionContact', { email: text(data.contactEmail) })
        : '';
      return [notice, contact].filter(Boolean).join(' ') || null;
    }
    case 'platform.announcement':
      return text(data.body).split('\n')[0] || null;
    case 'organization.change_request.decided':
      return data.outcome === 'REJECTED' ? reasonOr(data.reason, null) : null;
    case 'webhook.endpoint.auto_disabled': {
      const lead = t(
        `notifications.model.itsDeliveriesFailedSinceFailingsinceWith${platform ? 'Platform' : ''}`,
        {
          failingSince: day(data.failingSince),
        },
      );
      return text(data.lastError)
        ? t('notifications.model.leadLastErrorLasterror', {
            lead: lead,
            lastError: text(data.lastError),
          })
        : lead;
    }
    default:
      return null;
  }
}

/** The button on a notification's row, by what it leads to. */
export const NOTIFICATION_ACTIONS: Record<NotificationCategory, string> = {
  get vouchers() {
    return t('notifications.model.viewVoucher');
  },
  get credits() {
    return t('notifications.model.viewTransactions');
  },
  get billing() {
    return t('notifications.model.viewBilling');
  },
  get program() {
    return t('notifications.model.openProgram');
  },
  get requests() {
    return t('notifications.model.openProgram');
  },
  get webhooks() {
    return t('notifications.model.openWebhooks');
  },
  get announcements() {
    return t('notifications.model.read');
  },
};

/** For a System Admin every notification leads to the organization it is about. */
export const notificationAction = (category: NotificationCategory, voice: NotificationVoice) =>
  voice === 'platform' && category !== 'announcements'
    ? t('notifications.model.openOrganization')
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
      return t('notifications.model.vouchertitleIsWaitingForApproval', {
        voucherTitle: quoted(item.voucherTitle),
      });
    case 'voucherPublishFailed':
      return t('notifications.model.vouchertitleCouldntBePublished', {
        voucherTitle: quoted(item.voucherTitle),
      });
    case 'campaignApproval':
      return t(`notifications.model.campaignnameIsWaitingForYouTo${platform ? 'Platform' : ''}`, {
        campaignName: quoted(item.campaignName),
      });
    case 'licenseRenewal':
      return item.state === 'GRACE'
        ? t('notifications.model.plannameIsInItsGracePeriod', {
            planName: item.planName,
          })
        : t('notifications.model.plannameHasExpired', {
            planName: item.planName,
          });
    case 'memberDispute':
      return item.memberName
        ? t('notifications.model.membernameReportedAProblem', { memberName: item.memberName })
        : t('notifications.model.aMemberReportedAProblem');
    case 'paymentUnderpaid':
      return t('notifications.model.transferForPaymentcodeIsValueShort', {
        paymentCode: item.paymentCode,
        value: vnd(item.expectedVnd - item.receivedVnd),
      });
    case 'organizationApplication':
      return t('notifications.model.organizationnameAppliedToJoinOctap', {
        organizationName: item.organizationName,
      });
    case 'changeRequest':
      return t('notifications.model.requesttypeRequestIsWaitingForReview', {
        requestType: requestLabel(item.requestType),
      });
    case 'paymentTransfer':
      return item.status === 'MATCHED'
        ? t('notifications.model.owedrefundvndToRefundFromATransfer', {
            owedRefundVnd: vnd(item.owedRefundVnd),
            amountVnd: vnd(item.amountVnd),
          })
        : withReason(
            t('notifications.model.transferOfAmountvndMatchesNoOrder', {
              amountVnd: vnd(item.amountVnd),
            }),
            item.reason,
          );
  }
  return identityItemTitle(item as unknown as IdentityOpenItem);
}

/**
 * Core's identity open items (`identityDataAlert`, `identityRetentionOverdue`), newer than the
 * `@octap/contracts` this app is built with: read by name until it is bumped.
 */
interface IdentityOpenItem {
  kind: string;
  alertKind?: 'MANY_READS' | 'READ_OUTSIDE_REVIEW';
  actorEmail?: string | null;
  photos?: number;
  certificates?: number;
}

function identityItemTitle(item: IdentityOpenItem): string {
  if (item.kind === 'identityDataAlert')
    return item.alertKind === 'MANY_READS'
      ? t('notifications.model.manyIdentityLooks', { actor: item.actorEmail ?? '?' })
      : t('notifications.model.identityLookOutsideReview', { actor: item.actorEmail ?? '?' });
  if (item.kind === 'identityRetentionOverdue')
    return t('notifications.model.identityFilesOverdue', {
      photos: item.photos ?? 0,
      certificates: item.certificates ?? 0,
    });
  return item.kind;
}

/** The button an open item has; the identity ones lead to the identity access page. */
export const openItemAction = (kind: string): string =>
  (OPEN_ITEM_ACTIONS as Record<string, string>)[kind] ??
  (kind.startsWith('identity') ? t('notifications.model.reviewIdentityAccess') : '');

/** The one button an open item has, which leads to the screen that resolves it. */
export const OPEN_ITEM_ACTIONS: Record<OpenItemKind, string> = {
  get voucherApproval() {
    return t('notifications.model.review');
  },
  get voucherPublishFailed() {
    return t('notifications.model.fixAndRepublish');
  },
  get campaignApproval() {
    return t('notifications.model.reviewCampaign');
  },
  get licenseRenewal() {
    return t('notifications.model.renewLicense');
  },
  get paymentUnderpaid() {
    return t('notifications.model.payTheRest');
  },
  get organizationApplication() {
    return t('notifications.model.reviewApplication');
  },
  get changeRequest() {
    return t('notifications.model.reviewRequest');
  },
  get paymentTransfer() {
    return t('notifications.model.settleTransfer');
  },
  get memberDispute() {
    return t('notifications.model.answerDispute');
  },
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

/** A day heading in the page's language. */
export const dayGroupLabel = (group: DayGroup) =>
  ({
    Today: t('notifications.model.today'),
    Yesterday: t('notifications.model.yesterday'),
    'This week': t('notifications.model.thisWeek'),
    Older: t('notifications.model.older'),
  })[group];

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
  if (diff < 60_000) return t('notifications.model.ago.justNow');
  if (diff < 3_600_000)
    return t('notifications.model.ago.minutes', { n: Math.floor(diff / 60_000) });
  if (diff < DAY_MS) return t('notifications.model.ago.hours', { n: Math.floor(diff / 3_600_000) });
  if (diff < 7 * DAY_MS) return t('notifications.model.ago.days', { n: Math.floor(diff / DAY_MS) });
  return dateFormat({ day: 'numeric', month: 'short' }).format(new Date(iso));
}

/** `shortAgo` as a phrase: "4d ago", but "just now" and dates as they are. */
export function agoLabel(iso: string, now = Date.now()) {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const short = shortAgo(iso, now);
  return diff >= 60_000 && diff < 7 * DAY_MS
    ? t('notifications.model.ago.phrase', { short })
    : short;
}

/* ------------------------------------------------------------------ Live */

/**
 * Rules for event types Core sends that the published `@octap/contracts` doesn't have yet: the same
 * as Core's `NOTIFICATION_RULES` entry, trimmed to what the console uses. Remove an entry once a
 * release carries it.
 */
const LOCAL_RULES: Record<string, { console?: true; groupBy?: string; resolves?: OpenItemKind[] }> =
  {
    // Members' disputes: an open one waits in the bell until it is answered (Core: next release).
    'member.dispute.opened': { console: true, resolves: ['memberDispute'] },
    'member.dispute.resolved': { resolves: ['memberDispute'] },
    // A System Admin's announcement, for every member.
    'platform.announcement': { console: true },
    // Budget alerts and earns waiting for budget (Core: next @octap/contracts release).
    'credits.earn.awaiting_budget': { console: true, groupBy: 'organizationEndUserId' },
    'budget.issuance_unusual': { console: true },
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
    t('notifications.model.bell'),
    unread > 0 &&
      t('notifications.model.unread', {
        count: unread >= NOTIFICATION_UNREAD_CAP ? '99+' : String(unread),
      }),
    openItems > 0 &&
      t('notifications.model.openitemsNeedAction', {
        openItems: badgeCount(openItems),
      }),
  ]
    .filter(Boolean)
    .join(', ');

/* --------------------------------------------------------- Announcements */

/** What an announcement notification says in full, or `null` for any other type. */
export function announcementOf(notification: Pick<Notification, 'type' | 'data'>) {
  if ((notification.type as string) !== 'platform.announcement') return null;
  const data = notification.data;
  const link = text(data.link);
  return {
    title: text(data.title) || t('notifications.model.announcementFromOctap'),
    body: text(data.body) || null,
    // Core only accepts https links; checked again here so nothing else becomes a link.
    link: /^https:\/\//i.test(link) ? link : null,
  };
}

/** Core's limits for an announcement. */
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
  if (!title) problems.title = t('notifications.model.giveItATitle');
  else if (title.length > ANNOUNCEMENT_LIMITS.title)
    problems.title = t('notifications.model.atMostTitleCharacters', {
      title: ANNOUNCEMENT_LIMITS.title,
    });
  if (draft.body.trim().length > ANNOUNCEMENT_LIMITS.body)
    problems.body = t('notifications.model.atMostBodyCharacters', {
      body: ANNOUNCEMENT_LIMITS.body,
    });
  const link = draft.link.trim();
  if (link) {
    let url: URL | null = null;
    try {
      url = new URL(link);
    } catch {
      url = null;
    }
    if (!url || url.protocol !== 'https:')
      problems.link = t('notifications.model.useAFullHttpsLink');
  }
  if (draft.target !== 'ALL') {
    if (!draft.target.length)
      problems.target = t('notifications.model.pickAtLeastOneOrganizationOr');
    else if (draft.target.length > ANNOUNCEMENT_LIMITS.organizations)
      problems.target = t('notifications.model.atMostOrganizationsSendToAll', {
        organizations: ANNOUNCEMENT_LIMITS.organizations,
      });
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

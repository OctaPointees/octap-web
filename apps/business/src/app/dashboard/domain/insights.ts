import { differenceInCalendarDays, format, subDays } from 'date-fns';
import type { ConsoleIssuanceBudgetReadResponse } from '@octap/internal-sdk';
import type { ConsoleCredential } from '@octap/services';
import { isActiveKey } from '@/app/api-keys/domain/keys';
import { budgetAdvice } from './signals';
import type { MemberRow } from '@/app/members/hooks/useMembers';
import type { Reward } from '@/app/rewards/domain/draft';
import { NO_FILTERS, writeFilters, type RewardFilters } from '@/app/rewards/domain/filters';
import { STAGES, stageOf, type Stage } from '@/app/rewards/domain/stage';
import { currentLanguage, dateFormat, t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';
import { fmtNumber } from '@/utils/format';

const DAY_MS = 86_400_000;
/** How close a reward's closing date is before the dashboard mentions it. */
export const CLOSING_SOON_DAYS = 7;

/** One thing someone should look at, most urgent first. */
export interface AttentionItem {
  id: string;
  tone: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
  /** Opens the Rewards page. Items without it have nowhere to go yet. */
  rewards?: boolean;
  /** With `rewards`, opens this one reward on the page. */
  rewardId?: string;
  /** With `rewards`, the Vouchers page's filters to open it with (see `vouchersQuery`). */
  queryString?: string;
}

/** The Vouchers page's URL query for these filters, the same one its filter bar writes. */
const vouchersQuery = (filters: Partial<RewardFilters>) =>
  writeFilters(new URLSearchParams(), { ...NO_FILTERS, ...filters }).toString();

/** A closing date as the Vouchers page's date filters take it: the viewer's own day. */
const filterDay = (iso: string) => format(new Date(iso), 'yyyy-MM-dd');

/** Most urgent first. */
const URGENCY: AttentionItem['tone'][] = ['error', 'warning', 'info'];

/** Everything that needs someone, most urgent first. */
export function collectAttention(...groups: Array<AttentionItem | AttentionItem[] | null>) {
  return groups
    .flat()
    .filter((item): item is AttentionItem => item !== null)
    .sort((a, b) => URGENCY.indexOf(a.tone) - URGENCY.indexOf(b.tone));
}

const rewardCount = (n: number) => countOf(n, 'voucher');

/** The catalog at a glance. */
export function summarizeRewards(rewards: Reward[], now = Date.now()) {
  const stages = Object.fromEntries(Object.keys(STAGES).map((stage) => [stage, 0])) as Record<
    Stage,
    number
  >;
  for (const reward of rewards) stages[stageOf(reward, now)] += 1;

  // `status` is the Vouchers page filter that lists exactly the row's vouchers. Publishing,
  // Scheduled and Live have none: the page's Live covers all three (see `live` below).
  const pipeline: {
    id: string;
    label: string;
    count: number;
    tone: string;
    status?: string;
  }[] = [
    {
      id: 'drafts',
      label: t('dashboard.insights.drafts'),
      count: stages.draft + stages.rejected + stages.failed,
      tone: 'bg-base-content/25',
      status: 'draft,rejected',
    },
    {
      id: 'awaiting',
      label: t('dashboard.insights.awaitingApproval'),
      count: stages.pending_approval,
      tone: 'bg-warning',
      status: 'awaiting',
    },
    {
      id: 'publishing',
      label: t('dashboard.insights.publishing'),
      count: stages.publishing,
      tone: 'bg-info/60',
    },
    {
      id: 'scheduled',
      label: t('dashboard.insights.scheduled'),
      count: stages.scheduled,
      tone: 'bg-info',
    },
    { id: 'live', label: t('dashboard.insights.live'), count: stages.live, tone: 'bg-success' },
    {
      id: 'paused',
      label: t('dashboard.insights.paused'),
      count: stages.paused,
      tone: 'bg-warning/50',
      status: 'paused',
    },
    {
      id: 'ended',
      label: t('dashboard.insights.ended'),
      count: stages.claims_closed + stages.sold_out + stages.expired,
      tone: 'bg-neutral/50',
      status: 'ended',
    },
  ];

  return {
    stages,
    pipeline,
    /** Live as the Vouchers page counts it: claimable now, starting later, or being published. */
    live: stages.live + stages.scheduled + stages.publishing,
    drafts: stages.draft + stages.rejected + stages.failed,
    claimed: rewards.reduce((total, reward) => total + reward.claimedCount, 0),
    top: rewards
      .filter((reward) => reward.claimedCount > 0)
      .sort((a, b) => b.claimedCount - a.claimedCount)
      .slice(0, 5),
    /** The last day (`yyyy-mm-dd`, UTC) "Closing soon" looks ahead to, for the Vouchers filter. */
    closingSoonUntil: new Date(now + CLOSING_SOON_DAYS * DAY_MS).toISOString().slice(0, 10),
    closingSoon: rewards
      .filter((reward) => {
        if (stageOf(reward, now) !== 'live' || !reward.expiresAt) return false;
        return Date.parse(reward.expiresAt) - now <= CLOSING_SOON_DAYS * DAY_MS;
      })
      .sort((a, b) => Date.parse(a.expiresAt!) - Date.parse(b.expiresAt!)),
  };
}

/**
 * What in the catalog needs someone, and who can act on it. `rejected` is the person's own
 * rewards the Owner sent back (see `rejectedFor`), each opened straight from its row.
 */
export function rewardAttention(
  { stages, closingSoon }: ReturnType<typeof summarizeRewards>,
  owner: boolean,
  rejected: Reward[] = [],
): AttentionItem[] {
  const items: AttentionItem[] = [];
  for (const reward of rejected)
    items.push({
      id: `rejected-${reward.id}`,
      tone: 'error',
      title: t('dashboard.insights.yourVoucherTitleWasRejected', {
        title: reward.title,
      }),
      detail: reward.approval?.reason
        ? t('dashboard.insights.ownersReasonReason', {
            reason: reward.approval.reason,
          })
        : t('dashboard.insights.theOwnerGaveNoReasonChange'),
      rewards: true,
      rewardId: reward.id,
    });
  if (stages.failed)
    items.push({
      id: 'failed',
      tone: 'error',
      title: t('dashboard.insights.failedFailedToPublish', {
        failed: rewardCount(stages.failed),
      }),
      detail: t('dashboard.insights.openVouchersAndTryActivatingAgain'),
      rewards: true,
      // Failed publishes are listed under Draft: there's no filter for them alone.
      queryString: vouchersQuery({ status: ['draft'] }),
    });
  if (stages.pending_approval)
    items.push({
      id: 'approval',
      tone: 'warning',
      title: t(
        owner
          ? 'dashboard.insights.awaitingYourApproval'
          : 'dashboard.insights.awaitingOwnerApproval',
        { vouchers: rewardCount(stages.pending_approval) },
      ),
      detail: t('dashboard.insights.membersCantClaimAVoucherUntil'),
      rewards: true,
      queryString: vouchersQuery({ status: ['awaiting'] }),
    });
  if (stages.sold_out)
    items.push({
      id: 'sold-out',
      tone: 'warning',
      title: t('dashboard.insights.soldOutSoldOut', {
        sold_out: rewardCount(stages.sold_out),
      }),
      detail: owner
        ? t('dashboard.insights.raiseTheNumberAvailableToReopen')
        : t('dashboard.insights.theOwnerCanRaiseTheNumber'),
      rewards: true,
      queryString: vouchersQuery({ status: ['sold_out'] }),
    });
  if (closingSoon.length)
    items.push({
      id: 'closing',
      tone: 'info',
      title: t('dashboard.insights.lengthClosingWithinClosingSoonDays', {
        length: rewardCount(closingSoon.length),
        CLOSING_SOON_DAYS: CLOSING_SOON_DAYS,
      }),
      detail: t('dashboard.insights.claimsEndOnTheClosingDate'),
      rewards: true,
      // Live ones closing between the first and the last of them: exactly these.
      queryString: vouchersQuery({
        status: ['live'],
        closesFrom: filterDay(closingSoon[0]!.expiresAt!),
        closesTo: filterDay(closingSoon.at(-1)!.expiresAt!),
      }),
    });
  return items;
}

/**
 * Earns waiting for a top-up come first: customers are owed those points. Otherwise the highest of
 * the Owner's alert percentages reached (80 and 95 by default), judged on the fullest budget shard:
 * one dry shard holds earns back even while the others have points left.
 */
export function budgetAttention(
  budget: ConsoleIssuanceBudgetReadResponse | undefined,
): AttentionItem | null {
  const waiting = budget?.awaiting;
  if (waiting && waiting.earns > 0)
    return {
      id: 'budget',
      tone: 'error',
      title: t('dashboard.insights.earnsAwaitingBudget', {
        count: waiting.earns,
        points: fmtNumber(waiting.points),
      }),
      detail:
        waiting.capRaiseNeeded > 0
          ? t('dashboard.insights.raiseTheCapThenTopUp', {
              cap: fmtNumber(waiting.capRaiseNeeded),
              topUp: fmtNumber(waiting.topUpNeeded),
            })
          : t('dashboard.insights.topUpAtLeast', { topUp: fmtNumber(waiting.topUpNeeded) }),
    };
  if (!budget?.warningThreshold) return null;
  const critical = budget.warningThreshold >= 95;
  return {
    id: 'budget',
    tone: critical ? 'error' : 'warning',
    title: t('dashboard.insights.pointsBudgetIsOverWarningthresholdUsed', {
      warningThreshold: budget.warningThreshold,
    }),
    detail: budgetAdvice(critical, budget.topUpHeadroom),
  };
}

/** The active keys, most recently used first, and the latest use of any key, even a revoked one. */
export function summarizeKeys(keys: ConsoleCredential[]) {
  const usedAt = (key: ConsoleCredential) => (key.lastUsedAt ? Date.parse(key.lastUsedAt) : 0);
  const byUse = [...keys].sort((a, b) => usedAt(b) - usedAt(a));
  const active = byUse.filter(isActiveKey);
  return {
    active,
    latest: byUse[0]?.lastUsedAt ? byUse[0] : undefined,
    /** Live keys that can move real points. Sandbox write keys can't change anything real. */
    write: active.filter((key) => key.environment === 'LIVE' && key.scopes.includes('write'))
      .length,
  };
}

/** How many seven-day periods the joins chart covers. */
export const JOIN_WEEKS = 12;

/** Totals only, so no customer's name or contact details are kept for the dashboard. */
export interface MemberStats {
  counted: number;
  /** There are more members than were read, so the figures describe a sample. */
  capped: boolean;
  active: number;
  blocked: number;
  withEmail: number;
  withPhone: number;
  newLast7Days: number;
  newLast30Days: number;
  /** Oldest first. The last period ends today, so it is always a full seven days. */
  weeks: { from: string; to: string; count: number }[];
}

/** A day in a week's label: "Dec 1" in English, "1/12" in Vietnamese. */
const weekDay = (date: Date) =>
  currentLanguage() === 'vi'
    ? dateFormat({ day: 'numeric', month: 'numeric' }).format(date)
    : format(date, 'MMM d');

export function emptyMemberStats(now = new Date()): MemberStats {
  return {
    counted: 0,
    capped: false,
    active: 0,
    blocked: 0,
    withEmail: 0,
    withPhone: 0,
    newLast7Days: 0,
    newLast30Days: 0,
    weeks: Array.from({ length: JOIN_WEEKS }, (_, index) => {
      const to = subDays(now, (JOIN_WEEKS - 1 - index) * 7);
      return {
        from: weekDay(subDays(to, 6)),
        to: weekDay(to),
        count: 0,
      };
    }),
  };
}

/** Adds one member to the running totals. */
export function countMember(stats: MemberStats, member: MemberRow, now = new Date()) {
  stats.counted += 1;
  if (member.status === 'BLOCKED') stats.blocked += 1;
  else stats.active += 1;
  if (member.email) stats.withEmail += 1;
  if (member.phoneNumber) stats.withPhone += 1;

  // A join time slightly ahead of this device's clock still counts as today.
  const days = Math.max(0, differenceInCalendarDays(now, new Date(member.joinedAt)));
  if (days < 7) stats.newLast7Days += 1;
  if (days < 30) stats.newLast30Days += 1;
  const week = stats.weeks[JOIN_WEEKS - 1 - Math.floor(days / 7)];
  if (week) week.count += 1;
}

/** A webhook delivery without its event payload. */
export interface WebhookDelivery {
  id: string;
  status: 'DEAD_LETTER' | 'DELIVERED' | 'PENDING';
  eventType: string;
  attemptCount: number;
  nextAttemptAt: string;
  lastResponseStatus: number | null;
  lastError: string | null;
  updatedAt: string;
}

/** How the latest deliveries went. Ones still being retried don't count either way yet. */
export function summarizeDeliveries(deliveries: WebhookDelivery[]) {
  const delivered = deliveries.filter((delivery) => delivery.status === 'DELIVERED').length;
  const failed = deliveries.filter((delivery) => delivery.status === 'DEAD_LETTER');
  const settled = delivered + failed.length;
  return {
    delivered,
    failed,
    settled,
    retrying: deliveries.length - settled,
    /** Delivered share of the settled ones, 0 to 1. */
    rate: settled ? delivered / settled : null,
  };
}

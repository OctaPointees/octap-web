import { differenceInCalendarDays, format, subDays } from 'date-fns';
import type { ConsoleIssuanceBudgetReadResponse } from '@octap/internal-sdk';
import type { ConsoleCredential } from '@octap/services';
import { fmtNumber } from '@/utils/format';
import { isActiveKey } from '@/app/api-keys/domain/keys';
import { budgetAdvice } from './signals';
import type { MemberRow } from '@/app/members/hooks/useMembers';
import type { Reward } from '@/app/rewards/domain/draft';
import { NO_FILTERS, writeFilters, type RewardFilters } from '@/app/rewards/domain/filters';
import { STAGES, stageOf, type Stage } from '@/app/rewards/domain/stage';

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

const rewardCount = (n: number) => `${fmtNumber(n)} voucher${n === 1 ? '' : 's'}`;

/** The catalog at a glance. */
export function summarizeRewards(rewards: Reward[], now = Date.now()) {
  const stages = Object.fromEntries(Object.keys(STAGES).map((stage) => [stage, 0])) as Record<
    Stage,
    number
  >;
  for (const reward of rewards) stages[stageOf(reward, now)] += 1;

  // `status` is the Vouchers page filter that lists exactly the row's vouchers. Publishing,
  // Scheduled and Live have none: the page's Live covers all three (see `live` below).
  const pipeline: { label: string; count: number; tone: string; status?: string }[] = [
    {
      label: 'Drafts',
      count: stages.draft + stages.rejected + stages.failed,
      tone: 'bg-base-content/25',
      status: 'draft,rejected',
    },
    {
      label: 'Awaiting approval',
      count: stages.pending_approval,
      tone: 'bg-warning',
      status: 'awaiting',
    },
    { label: 'Publishing', count: stages.publishing, tone: 'bg-info/60' },
    { label: 'Scheduled', count: stages.scheduled, tone: 'bg-info' },
    { label: 'Live', count: stages.live, tone: 'bg-success' },
    { label: 'Paused', count: stages.paused, tone: 'bg-warning/50', status: 'paused' },
    {
      label: 'Ended',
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
      title: `Your voucher “${reward.title}” was rejected`,
      detail: reward.approval?.reason
        ? `Owner's reason: ${reward.approval.reason}`
        : 'The Owner gave no reason. Change it and submit it again.',
      rewards: true,
      rewardId: reward.id,
    });
  if (stages.failed)
    items.push({
      id: 'failed',
      tone: 'error',
      title: `${rewardCount(stages.failed)} failed to publish`,
      detail: 'Open Vouchers and try activating again.',
      rewards: true,
      // Failed publishes are listed under Draft: there's no filter for them alone.
      queryString: vouchersQuery({ status: ['draft'] }),
    });
  if (stages.pending_approval)
    items.push({
      id: 'approval',
      tone: 'warning',
      title: `${rewardCount(stages.pending_approval)} awaiting ${owner ? 'your' : "the Owner's"} approval`,
      detail: "Members can't claim a voucher until it's approved.",
      rewards: true,
      queryString: vouchersQuery({ status: ['awaiting'] }),
    });
  if (stages.sold_out)
    items.push({
      id: 'sold-out',
      tone: 'warning',
      title: `${rewardCount(stages.sold_out)} sold out`,
      detail: owner
        ? 'Raise the number available to reopen claims.'
        : 'The Owner can raise the number available to reopen claims.',
      rewards: true,
      queryString: vouchersQuery({ status: ['sold_out'] }),
    });
  if (closingSoon.length)
    items.push({
      id: 'closing',
      tone: 'info',
      title: `${rewardCount(closingSoon.length)} closing within ${CLOSING_SOON_DAYS} days`,
      detail: "Claims end on the closing date and it can't be extended once published.",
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
 * Core raises this at 80% and 95%, judged on the fullest budget shard: one dry shard refuses earns
 * even while the others have points left, so the warning can come before the total looks low.
 */
export function budgetAttention(
  budget: ConsoleIssuanceBudgetReadResponse | undefined,
): AttentionItem | null {
  if (!budget?.warningThreshold) return null;
  const critical = budget.warningThreshold === 95;
  return {
    id: 'budget',
    tone: critical ? 'error' : 'warning',
    title: `Points budget is over ${budget.warningThreshold}% used`,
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
  linked: number;
  withEmail: number;
  withPhone: number;
  newLast7Days: number;
  newLast30Days: number;
  /** Oldest first. The last period ends today, so it is always a full seven days. */
  weeks: { from: string; to: string; count: number }[];
}

export function emptyMemberStats(now = new Date()): MemberStats {
  return {
    counted: 0,
    capped: false,
    active: 0,
    blocked: 0,
    linked: 0,
    withEmail: 0,
    withPhone: 0,
    newLast7Days: 0,
    newLast30Days: 0,
    weeks: Array.from({ length: JOIN_WEEKS }, (_, index) => {
      const to = subDays(now, (JOIN_WEEKS - 1 - index) * 7);
      return { from: format(subDays(to, 6), 'MMM d'), to: format(to, 'MMM d'), count: 0 };
    }),
  };
}

/** Adds one member to the running totals. */
export function countMember(stats: MemberStats, member: MemberRow, now = new Date()) {
  stats.counted += 1;
  if (member.status === 'BLOCKED') stats.blocked += 1;
  else stats.active += 1;
  if (member.externalMemberId) stats.linked += 1;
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
    rate: settled ? Math.round((delivered / settled) * 100) : null,
  };
}

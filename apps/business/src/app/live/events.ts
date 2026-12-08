import type { QueryKey } from '@tanstack/react-query';
import { licenseKeys } from '@/app/billing/hooks/useLicense';
import { dashboardKeys } from '@/app/dashboard/hooks/useDashboardData';
import { evidenceKeys } from '@/app/evidence/useEvidence';
import { memberKeys } from '@/app/members/hooks/useMembers';
import { batchKeys } from '@/app/rewards/hooks/useBatches';
import { rewardKeys } from '@/app/rewards/hooks/useRewards';
import { webhookKeys } from '@/app/webhooks/hooks/useWebhooks';
import { programRequestKeys } from '@/app/settings/hooks/useProgramRequests';
import { transactionKeys } from '@/app/transactions/hooks/useTransactions';

/**
 * What changed, as Core's console event stream reports it (`@octap/contracts`,
 * `OrganizationEventSubject`, OCT-326). Only IDs: the data itself is read again through the normal
 * routes and their access checks.
 */
export type EventSubject =
  | { kind: 'voucher'; id: string; batchId: string | null }
  | { kind: 'voucherOwnership'; id: string; voucherId: string; memberId: string }
  | { kind: 'loyaltyTransaction'; id: string; memberId: string }
  | { kind: 'issuanceBudget' }
  | { kind: 'license' }
  | { kind: 'program' }
  | { kind: 'webhookEndpoint'; id: string }
  | { kind: 'changeRequest'; id: string }
  | { kind: 'announcement'; id: string };

/** One message of the stream: SSE `event` is `type`, SSE `id` is `sequence`, `data` is this. */
export interface OrganizationStreamEvent {
  id: string;
  sequence: number;
  type: string;
  subject: EventSubject;
  occurredAt: string;
}

/** Messages about the stream itself, sent as the SSE `event` with no `id`. */
export const STREAM_CONTROL = {
  /** Events since `Last-Event-ID` are gone (kept 30 days, at most 1000 back): reload everything. */
  reset: 'stream.reset',
  /** The Google ID token expired; the stream closes. The app signs out at that point anyway. */
  tokenExpired: 'stream.token_expired',
  /** No longer an active member of an active organization; the stream closes. Don't reconnect. */
  accessRevoked: 'stream.access_revoked',
} as const;

/** The subjects this app reloads screens for; a newer Core's other subjects are ignored. */
const SUBJECT_KINDS: string[] = [
  'voucher',
  'voucherOwnership',
  'loyaltyTransaction',
  'issuanceBudget',
  'license',
  'program',
  'webhookEndpoint',
  'changeRequest',
  'announcement',
];

/** Reads a stream message's data, or `null` if it isn't one this app understands. */
export function readStreamEvent(data: string): OrganizationStreamEvent | null {
  try {
    const event = JSON.parse(data) as Partial<OrganizationStreamEvent>;
    const kind = event.subject?.kind;
    if (typeof event.id !== 'string' || typeof event.type !== 'string' || !kind) return null;
    if (!SUBJECT_KINDS.includes(kind)) return null;
    return event as OrganizationStreamEvent;
  } catch {
    return null;
  }
}

/**
 * The cached data an event makes stale. Only queries on screen are fetched again; the rest are
 * marked stale and reload when next shown. Every event may also have queued a webhook delivery,
 * so the delivery list goes stale too.
 */
export function staleKeys(organizationId: string, subject: EventSubject): QueryKey[] {
  const deliveries = webhookKeys.deliveries(organizationId);
  switch (subject.kind) {
    case 'voucher':
      // The list feeds the Vouchers page, the dashboards and the sidebar badge.
      return [
        rewardKeys.list(organizationId),
        subject.batchId
          ? batchKeys.detail(organizationId, subject.batchId)
          : batchKeys.all(organizationId),
        // Batch lists count their vouchers by status.
        [...batchKeys.all(organizationId), 'list'],
        // An open evidence view, such as terms that just reached the ledger.
        evidenceKeys.all(organizationId),
        deliveries,
      ];
    case 'voucherOwnership':
      return [
        rewardKeys.list(organizationId),
        // The voucher's page lists its copies.
        rewardKeys.copies(organizationId, subject.voucherId),
        memberKeys.vouchers(organizationId, subject.memberId),
        memberKeys.detail(organizationId, subject.memberId),
        evidenceKeys.all(organizationId),
        deliveries,
      ];
    case 'loyaltyTransaction':
      return [
        // A paid claim is confirmed by its points transaction, whose subject names no voucher, and
        // its counts move: only the copies and list on screen are read again.
        rewardKeys.copies(organizationId),
        rewardKeys.list(organizationId),
        memberKeys.transactions(organizationId, subject.memberId),
        memberKeys.detail(organizationId, subject.memberId),
        memberKeys.level(organizationId, subject.memberId),
        [...memberKeys.all(organizationId), 'list'],
        memberKeys.stats(organizationId),
        // The Transactions page, every filter and page of it.
        transactionKeys.all(organizationId),
        dashboardKeys.budget(organizationId),
        evidenceKeys.all(organizationId),
        deliveries,
      ];
    case 'issuanceBudget':
      return [dashboardKeys.budget(organizationId), evidenceKeys.all(organizationId), deliveries];
    case 'program':
      // Program set-up, earn rate and top-ups: the budget and the program's requests.
      return [
        dashboardKeys.budget(organizationId),
        programRequestKeys.list(organizationId),
        evidenceKeys.all(organizationId),
        deliveries,
      ];
    case 'changeRequest':
      return [programRequestKeys.list(organizationId), deliveries];
    case 'webhookEndpoint':
      return [webhookKeys.endpoints(organizationId), deliveries];
    case 'license':
      // The license, its usage and the Owner's orders: a payment matched, a renewal, a warning.
      return [licenseKeys.all(organizationId), deliveries];
    case 'announcement':
      // OCT-396: in-app only, never a webhook, and nothing but the notifications shows it.
      return [];
  }
}

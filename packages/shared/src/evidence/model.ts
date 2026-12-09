/**
 * On-chain evidence (OCT-328), the part both portals share: what a ledger record proves, in plain
 * words, and how sure we are of it. Core decides each record's state (`LedgerRecord`); this file
 * only puts it into words, so every screen says the same thing the same way.
 *
 * One `Evidence` always answers four questions, in this order: what happened, what this proves,
 * its state and when it was confirmed, and how to check it yourself. Ledger identifiers only
 * appear in `ids`, which the view keeps under "Details".
 *
 * Plain functions with no React and no relative imports, so `node --test` can check them.
 */
import type {
  ConsoleIssuanceBudgetReadResponse,
  ConsoleLedgerProgramResponse,
  ConsoleLedgerReconciliationResponse,
  ConsoleLedgerVoucherOwnershipResponse,
  ConsoleLedgerVoucherTermsResponse,
  IssuanceBudgetTopUp,
  LedgerRecord,
  LoyaltyTransactionDto,
  VoucherOwnershipStatus,
  VoucherPublishStatus,
} from '@octap/internal-sdk';

export type { LedgerRecord };

/**
 * - `confirmed`: a write the ledger has accepted. Only this and `matches` prove anything.
 * - `matches`: a reading of the ledger that agrees with what OctaP shows.
 * - `pending`: sent, or still on its way; the ledger hasn't accepted it yet.
 * - `failed`: it never reached the ledger.
 * - `mismatch`: the ledger says something else than OctaP.
 * - `unavailable`: the ledger couldn't be read just now.
 * - `sandbox`: test data, which never goes to the ledger.
 */
export type EvidenceState =
  'confirmed' | 'matches' | 'pending' | 'failed' | 'mismatch' | 'unavailable' | 'sandbox';

export type EvidenceTone = 'success' | 'info' | 'error' | 'warning' | 'neutral';

/** Each state's words. A state is never told by colour alone: the label always goes with it. */
export const EVIDENCE_STATES: Record<
  EvidenceState,
  { label: string; tone: EvidenceTone; proven: boolean }
> = {
  confirmed: { label: 'On the ledger', tone: 'success', proven: true },
  matches: { label: 'Matches the ledger', tone: 'success', proven: true },
  pending: { label: 'Waiting for the ledger', tone: 'info', proven: false },
  failed: { label: 'Not on the ledger', tone: 'error', proven: false },
  mismatch: { label: "Doesn't match the ledger", tone: 'error', proven: false },
  unavailable: { label: 'Ledger unreachable', tone: 'warning', proven: false },
  sandbox: { label: 'Sandbox, not on the ledger', tone: 'neutral', proven: false },
};

/** The promise behind every confirmed record. */
export const LEDGER_PROMISE =
  'This is recorded on a public ledger. Neither the store nor OctaP can change or delete it.';

/** Said while a record waits for the ledger. The view updates by itself when it is accepted. */
const WAITING =
  'OctaP has sent this to the public ledger and is waiting for it to be accepted. It proves nothing until then. This page updates by itself.';

const SANDBOX =
  'This was made with a sandbox key, for testing. Sandbox activity never goes to the public ledger, so there is nothing to check.';

/** What a ledger identifier points at, for the explorer. */
export type LedgerIdKind = 'transaction' | 'object';

/** A ledger identifier, shown only under "Details". */
export interface LedgerId {
  label: string;
  id: string;
  kind: LedgerIdKind;
}

/** One line of the readable summary of a ledger record. */
export interface EvidenceFact {
  label: string;
  value: string;
}

/** One step of the status timeline. */
export interface EvidenceStep {
  label: string;
  state: EvidenceState;
  /** When the ledger accepted it, or when it was read. */
  at: string | null;
  /** A short note under the step, such as why it failed. */
  note?: string;
}

export interface Evidence {
  /** What kind of thing this is the evidence of, as the view's title. */
  subject: string;
  state: EvidenceState;
  /** 1. What happened, in business words. */
  happened: string;
  /** Who and what it concerns, under `happened`. */
  context?: string;
  /** 2. What this proves; when it isn't proven, why not (yet). */
  proves: string;
  /** 3. Its state in a sentence, and when the ledger confirmed it or was read. */
  status: string;
  at: string | null;
  steps: EvidenceStep[];
  /** 4. A short, readable summary of the ledger record. */
  receipt: EvidenceFact[];
  /** Ledger identifiers, under "Details". */
  ids: LedgerId[];
  /** What the explorer link opens: the main transaction, or the main object. */
  explorer: LedgerId | null;
  /** The figure the view leads with, such as the points that moved or a balance. */
  figure?: EvidenceFigure;
  /** Who took part, and what moved from one to the other. */
  parties?: EvidenceParties;
  /** The voucher itself, drawn the way members see it. */
  voucher?: VoucherFace;
}

/** What a party did: the store runs the program, the member holds an account, OctaP records. */
export type PartyRole = 'member' | 'store' | 'octap';

export interface EvidenceParty {
  role: PartyRole;
  name: string;
  /** Its part in this record, such as "Ledger account" or "Points budget". */
  detail: string;
}

/** One party, or two with what moved from the first to the second. */
export interface EvidenceParties {
  from: EvidenceParty;
  to?: EvidenceParty;
  moved?: string;
}

export interface EvidenceFigure {
  value: string;
  unit: string;
  /** Points coming in (`in`), going out (`out`), or a standing figure (`none`). */
  direction: 'in' | 'out' | 'none';
}

/** A voucher as members see it, with its serial when it is one member's. */
export interface VoucherFace {
  title: string;
  benefit?: string;
  price: string;
  validity?: string;
  code?: string;
  serial?: string;
  /** Stamped across a voucher that is no longer open: "Used", "Refunded". */
  stamp?: string;
}

/** What the screen knows about the people around a record. Names are only context. */
export interface EvidenceContext {
  memberName?: string | null;
  storeName?: string | null;
}

/* ------------------------------------------------------------------ Formatting */

const numbers = new Intl.NumberFormat('en-US');
const points = (amount: number) => `${numbers.format(amount)} ${amount === 1 ? 'point' : 'points'}`;
const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

/** A time as the evidence view shows it, in the viewer's own time zone. */
export const formatWhen = (iso: string) => dateTime.format(new Date(iso));

const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

/** How long the ledger took to accept something, in words: "under a minute", "3 minutes". */
export function confirmedWithin(from: string, to: string): string {
  const minutes = Math.round((Date.parse(to) - Date.parse(from)) / 60_000);
  if (minutes < 1) return 'under a minute';
  if (minutes < 120) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  const hours = Math.round(minutes / 60);
  return `${hours} hours`;
}

const memberParty = (context: EvidenceContext, detail: string): EvidenceParty => ({
  role: 'member',
  name: context.memberName || 'The member',
  detail,
});
const storeParty = (context: EvidenceContext, detail: string): EvidenceParty => ({
  role: 'store',
  name: context.storeName || 'The store',
  detail,
});

/** `7xK…9aQ`: the start and end of an identifier, enough to recognise it. */
export function shortId(id: string, head = 6, tail = 4): string {
  return id.length <= head + tail + 1 ? id : `${id.slice(0, head)}…${id.slice(-tail)}`;
}

export type LedgerNetwork = 'testnet' | 'mainnet';

/** The page for an identifier on Suiscan, the public explorer; null if the network isn't known. */
export function explorerUrl(network: LedgerNetwork | null, id: LedgerId): string | null {
  if (!network) return null;
  return `https://suiscan.xyz/${network}/${id.kind === 'transaction' ? 'tx' : 'object'}/${id.id}`;
}

/** Reads the deployment's network setting; anything else means "not known". */
export const ledgerNetworkOf = (value: unknown): LedgerNetwork | null =>
  value === 'testnet' || value === 'mainnet' ? value : null;

/* ------------------------------------------------------------------ States */

/** A ledger record's state. Core decides it; nothing here guesses from a business status. */
export function stateOfRecord(record: LedgerRecord): EvidenceState {
  return record.status === 'CONFIRMED'
    ? 'confirmed'
    : record.status === 'FAILED'
      ? 'failed'
      : 'pending';
}

/** A transaction's marker, or null when nothing about it goes to the ledger (an expiry). */
export function transactionState(tx: LoyaltyTransactionDto): EvidenceState | null {
  if (tx.isSandbox) return 'sandbox';
  return tx.ledger ? stateOfRecord(tx.ledger) : null;
}

type FailedTransaction = Pick<LoyaltyTransactionDto, 'status' | 'transactionType' | 'failureCode'>;

/**
 * Why a FAILED earn, redemption or voucher claim failed, from the code Core kept on it: a short
 * label for a list, and a sentence that says what to do. Null on any other transaction. One that
 * failed before Core kept the reason has none.
 */
export function failureReason(tx: FailedTransaction): { label: string; detail: string } | null {
  if (tx.status !== 'FAILED') return null;
  switch (tx.failureCode) {
    case 'BUDGET_EXHAUSTED':
      return {
        label: 'Budget ran out',
        detail:
          "The program's points budget ran out, so no points were written. Top up the budget, then send the earn again with a new key.",
      };
    case 'REJECTED':
      return {
        label: 'Refused by the ledger',
        detail:
          tx.transactionType === 'EARN'
            ? 'The ledger refused to record these points. Send the earn again with a new key; if it fails again, contact OctaP support.'
            : "The ledger refused the customer's signed spend. The customer can try again.",
      };
    case 'NOT_SIGNED':
      return {
        label: 'Not approved in time',
        detail:
          "The customer didn't approve it in time, so the held points went back to their balance.",
      };
    default:
      return { label: 'Reason not recorded', detail: 'OctaP has no reason recorded for this one.' };
  }
}

/** A voucher's terms marker, from its publish status; null for one never taken live. */
export function voucherTermsState(publishStatus: VoucherPublishStatus): EvidenceState | null {
  switch (publishStatus) {
    case 'PUBLISHED':
      return 'confirmed';
    case 'PUBLISHING':
      return 'pending';
    case 'FAILED':
      return 'failed';
    default:
      return null;
  }
}

/**
 * A member's voucher marker, from its status where that alone is certain: Core only makes it
 * AVAILABLE, REDEEMED or EXPIRED after the ledger accepted it, and RESERVED while it waits. A
 * CANCELLED one may be a grant that failed or a refund still on its way: null, so the screen reads
 * its ledger record instead of guessing.
 */
export function voucherOwnershipState(status: VoucherOwnershipStatus): EvidenceState | null {
  switch (status) {
    case 'RESERVED':
      return 'pending';
    case 'AVAILABLE':
    case 'REDEEMED':
    case 'EXPIRED':
      return 'confirmed';
    default:
      return null;
  }
}

export function balanceState(check: ConsoleLedgerReconciliationResponse): EvidenceState {
  switch (check.status) {
    case 'MATCH':
      return 'matches';
    case 'MISMATCH':
      return 'mismatch';
    case 'PENDING':
      return 'pending';
    default:
      return 'unavailable';
  }
}

export function programState(program: ConsoleLedgerProgramResponse): EvidenceState {
  if (program.policyStatus === 'MATCH') return 'matches';
  return program.policyStatus === 'MISMATCH' ? 'mismatch' : 'unavailable';
}

/** Anything still waiting for the ledger: the screen keeps checking until it isn't. */
export const isWaiting = (state: EvidenceState | null | undefined) => state === 'pending';

/** How often a view still waiting for the ledger reads it again, when no live update came first. */
export const WAITING_REFRESH_MS = 5_000;

/** A query's `refetchInterval` for evidence: keep reading only while something waits. */
export const refreshWhileWaiting = (query: {
  state: { data?: { state: EvidenceState } | null };
}): number | false => (isWaiting(query.state.data?.state) ? WAITING_REFRESH_MS : false);

/* ------------------------------------------------------------------ Shared parts */

const transactionId = (label: string, digest: string | null): LedgerId[] =>
  digest ? [{ label, id: digest, kind: 'transaction' }] : [];

/** The status sentence for a write. */
function writeStatus(state: EvidenceState, at: string | null): string {
  if (state === 'confirmed')
    return at ? `Accepted by the ledger on ${formatWhen(at)}.` : 'Accepted by the ledger.';
  if (state === 'pending') return 'Sent to the ledger, waiting for it to be accepted.';
  if (state === 'failed') return 'It never reached the ledger.';
  return EVIDENCE_STATES[state].label;
}

/** The step a record adds to the timeline. */
const stepOf = (label: string, record: LedgerRecord, note?: string): EvidenceStep => ({
  label,
  state: stateOfRecord(record),
  at: record.confirmedAt,
  ...(note ? { note } : {}),
});

/* ------------------------------------------------------------------ Points history */

const TX_SUBJECT: Record<LoyaltyTransactionDto['transactionType'], string> = {
  EARN: 'Points earned',
  REDEEM: 'Points redeemed',
  REVERSAL: 'Points given back',
  EXPIRY: 'Points expired',
  TRANSFER: 'Points moved',
  ADJUSTMENT: 'Points adjusted',
};

/**
 * Why an earn got extra points: the boost and level as text, such as "2.5x · Gold", and the campaign
 * that added to it, or `null` for none.
 * `multiplierBps` is the whole boost (10000 is 1x). The level is the member's level at the time.
 * Shown on the transactions page and in an earn's evidence (OCT-413), since the ledger names the level.
 */
export function extraPoints(tx: {
  multiplierBps?: number;
  campaignId?: string | null;
  level?: { name: string } | null;
}): { text: string; campaignId: string | null } | null {
  const bps = tx.multiplierBps ?? 10_000;
  if (bps <= 10_000) return null;
  const times = `${bps / 10_000}x`;
  return {
    text: tx.level?.name ? `${times} · ${tx.level.name}` : times,
    campaignId: tx.campaignId ?? null,
  };
}

/** The same in one line of text, for places that can't hold a link. */
export function extraPointsLabel(tx: {
  multiplierBps?: number;
  campaignId?: string | null;
  level?: { name: string } | null;
}): string | null {
  const bps = tx.multiplierBps ?? 10_000;
  if (bps <= 10_000) return null;
  const why = [tx.level?.name, tx.campaignId ? 'campaign' : null].filter(Boolean).join(' + ');
  return why ? `${bps / 10_000}x · ${why}` : `${bps / 10_000}x`;
}

/**
 * A points transaction: did this earn, redemption or reversal really happen, and for how much?
 * Null when nothing about it goes to the ledger.
 */
export function transactionEvidence(
  tx: LoyaltyTransactionDto,
  context: EvidenceContext = {},
): Evidence | null {
  const state = transactionState(tx);
  if (!state) return null;
  const amount = tx.pointsAmount ?? tx.estimatedPoints ?? null;
  const howMany = amount === null ? 'Points' : points(amount);
  const order = tx.receiptReference ? ` for order ${tx.receiptReference}` : '';
  const reversedType = (tx.metadata as { reversedTransactionType?: string } | null | undefined)
    ?.reversedTransactionType;
  const happened =
    tx.transactionType === 'EARN'
      ? `${howMany} earned${order}`
      : tx.transactionType === 'REDEEM'
        ? `${howMany} redeemed${order}`
        : tx.transactionType === 'REVERSAL'
          ? reversedType === 'EARN'
            ? `${howMany} taken back from an earlier earn`
            : `${howMany} given back from an earlier redemption`
          : `${TX_SUBJECT[tx.transactionType]}: ${howMany}`;
  const record = tx.ledger;
  const at = record?.confirmedAt ?? null;
  // Points reach the member on an earn, or when a redemption is given back.
  const toMember =
    tx.transactionType === 'EARN' || (tx.transactionType === 'REVERSAL' && reversedType !== 'EARN');
  const moves = ['EARN', 'REDEEM', 'REVERSAL'].includes(tx.transactionType);
  const member = memberParty(context, 'Their own ledger account');
  const store = storeParty(context, 'Points budget');

  const proves =
    state === 'sandbox'
      ? SANDBOX
      : state === 'pending'
        ? WAITING
        : state === 'failed'
          ? [
              tx.transactionType === 'EARN'
                ? 'This never reached the public ledger, so nothing changed: the member got no points.'
                : tx.transactionType === 'REDEEM'
                  ? 'This never reached the public ledger, so nothing was charged: the member kept their points.'
                  : "OctaP gave these points back, but the public ledger didn't record it, so the two now differ. Contact OctaP support with this page.",
              failureReason(tx)?.detail,
            ]
              .filter(Boolean)
              .join(' ')
          : `${LEDGER_PROMISE} ${
              tx.transactionType === 'EARN'
                ? `The member's own account on the ledger received these ${howMany.toLowerCase()}.`
                : tx.transactionType === 'REDEEM'
                  ? `The ledger took these ${howMany.toLowerCase()} from the member's own account.`
                  : "The member's own account on the ledger shows the same change."
            }`;

  return {
    subject: TX_SUBJECT[tx.transactionType],
    state,
    happened,
    proves,
    status: state === 'sandbox' ? 'Test data only.' : writeStatus(state, at),
    at,
    steps:
      record && state !== 'sandbox'
        ? [
            { label: 'Recorded by OctaP', state: 'confirmed', at: tx.createdAt },
            stepOf('Accepted by the ledger', record),
          ]
        : [],
    receipt: [
      ...(context.memberName ? [{ label: 'Member', value: context.memberName }] : []),
      ...(amount !== null ? [{ label: 'Points', value: numbers.format(amount) }] : []),
      ...(tx.transactionType === 'EARN' && extraPointsLabel(tx)
        ? [{ label: 'Extra points', value: extraPointsLabel(tx)! }]
        : []),
      ...(tx.receiptReference ? [{ label: 'Order', value: tx.receiptReference }] : []),
      ...(tx.purchaseAmount ? [{ label: 'Purchase', value: vnd.format(tx.purchaseAmount) }] : []),
      { label: 'Recorded by OctaP', value: formatWhen(tx.createdAt) },
      ...(at
        ? [
            { label: 'Accepted by the ledger', value: formatWhen(at) },
            { label: 'Confirmed within', value: confirmedWithin(tx.createdAt, at) },
          ]
        : []),
    ],
    ids: transactionId('Ledger transaction', record?.digest ?? null),
    explorer: record?.digest ? transactionId('Ledger transaction', record.digest)[0] : null,
    figure:
      amount === null
        ? undefined
        : {
            value: `${toMember ? '+' : '−'}${numbers.format(amount)}`,
            unit: amount === 1 ? 'point' : 'points',
            direction: toMember ? 'in' : 'out',
          },
    parties: moves
      ? {
          from: toMember ? store : member,
          to: toMember ? member : store,
          moved:
            state === 'failed'
              ? 'Nothing moved'
              : state === 'pending'
                ? 'On the way'
                : amount === null
                  ? undefined
                  : points(amount),
        }
      : { from: member },
  };
}

/* ------------------------------------------------------------------ Member balance */

/** A member's balance: is it the same as the member's account on the ledger? */
export function balanceEvidence(
  check: ConsoleLedgerReconciliationResponse,
  context: EvidenceContext = {},
): Evidence {
  const state = balanceState(check);
  const recorded = points(check.recordedBalance);
  const account: LedgerId[] = check.creditAccountId
    ? [{ label: "Member's ledger account", id: check.creditAccountId, kind: 'object' }]
    : [];
  const proves =
    state === 'matches'
      ? check.creditAccountId
        ? `The member's own account on the public ledger holds exactly ${recorded}. The ledger, not OctaP, is the final word on this balance.`
        : "The member hasn't earned yet, so there's no account on the ledger and both sides hold 0 points."
      : state === 'mismatch'
        ? `OctaP shows ${recorded}, but the member's account on the public ledger holds ${points(check.ledgerBalance ?? 0)}. The ledger is the final word. Contact OctaP support with this page.`
        : state === 'pending'
          ? "Some points are still on their way to the ledger, so the two can't be compared yet. Check again in a moment."
          : "The public ledger couldn't be reached just now, so the balance wasn't checked. This says nothing about the balance itself.";

  return {
    subject: 'Member balance',
    state,
    happened:
      state === 'matches'
        ? 'OctaP and the ledger hold the same balance'
        : state === 'mismatch'
          ? "OctaP and the ledger don't agree on this balance"
          : state === 'pending'
            ? 'Some points are still on their way to the ledger'
            : 'The balance was not compared just now',
    proves,
    status:
      state === 'unavailable'
        ? `Tried on ${formatWhen(check.checkedAt)}.`
        : `Compared with the ledger on ${formatWhen(check.checkedAt)}.`,
    at: check.checkedAt,
    steps: [],
    receipt: [
      { label: 'Balance in OctaP', value: numbers.format(check.recordedBalance) },
      ...(check.ledgerBalance !== null
        ? [{ label: 'Balance on the ledger', value: numbers.format(check.ledgerBalance) }]
        : []),
      ...(check.difference
        ? [{ label: 'Difference', value: numbers.format(check.difference) }]
        : []),
      { label: 'Compared on', value: formatWhen(check.checkedAt) },
    ],
    ids: account,
    explorer: account[0] ?? null,
    figure: {
      value: numbers.format(check.recordedBalance),
      unit: check.recordedBalance === 1 ? 'point' : 'points',
      direction: 'none',
    },
    parties: {
      from: memberParty(
        context,
        check.creditAccountId
          ? 'Holds the balance on their own ledger account'
          : 'No ledger account yet',
      ),
    },
  };
}

/* ------------------------------------------------------------------ Vouchers */

/** Voucher terms: are these the exact terms customers were promised, frozen when it went live? */
export function voucherTermsEvidence(
  ledger: ConsoleLedgerVoucherTermsResponse,
  voucher: { title: string; terms?: EvidenceFact[]; face?: Omit<VoucherFace, 'title'> },
  context: EvidenceContext = {},
): Evidence | null {
  const record = ledger.published;
  if (!record) return null;
  const state = stateOfRecord(record);
  const terms: LedgerId[] = ledger.termsObjectId
    ? [{ label: 'Frozen terms', id: ledger.termsObjectId, kind: 'object' }]
    : [];
  const ids = [...terms, ...transactionId('Publishing transaction', record.digest)];
  return {
    subject: 'Voucher terms',
    state,
    happened:
      state === 'failed'
        ? `“${voucher.title}” could not go live`
        : `“${voucher.title}” went live with these terms`,
    proves:
      state === 'confirmed'
        ? 'These terms were frozen on a public ledger when the voucher went live. Neither the store nor OctaP can change them, so every member who claims it is held to exactly these terms.'
        : state === 'pending'
          ? `${WAITING} The voucher goes live once its terms are on the ledger.`
          : 'The terms never reached the public ledger, so the voucher did not go live and no member could claim it.',
    status: writeStatus(state, record.confirmedAt),
    at: record.confirmedAt,
    steps: [stepOf('Terms frozen on the ledger', record)],
    receipt: [
      ...(voucher.terms ?? []),
      ...(record.confirmedAt
        ? [{ label: 'Frozen on', value: formatWhen(record.confirmedAt) }]
        : []),
    ],
    ids,
    explorer: terms[0] ?? ids[0] ?? null,
    voucher: voucher.face && { title: voucher.title, ...voucher.face },
    parties: { from: storeParty(context, 'Issued the voucher and set its terms') },
  };
}

/** A member's voucher: does this member really hold it, under those terms? */
export function voucherOwnershipEvidence(
  ledger: ConsoleLedgerVoucherOwnershipResponse,
  owned: {
    voucherTitle: string;
    serialCode: string;
    memberName?: string | null;
    pointsCost?: number | null;
    /** The voucher as members see it, without its title and serial. */
    face?: Omit<VoucherFace, 'title' | 'serial' | 'price' | 'stamp'>;
  },
  context: EvidenceContext = {},
): Evidence | null {
  const { issued, used, refunded } = ledger;
  if (!issued) return null;
  const paid = !!owned.pointsCost;
  const steps: EvidenceStep[] = [
    stepOf(paid ? `Claimed for ${points(owned.pointsCost!)}` : 'Given for free', issued),
    ...(used
      ? [
          stepOf(
            'Used',
            used,
            used.status === 'FAILED'
              ? "This use didn't go through; the voucher stayed unused."
              : undefined,
          ),
        ]
      : []),
    ...(refunded ? [stepOf('Refunded', refunded)] : []),
  ];
  const states = steps.map((step) => step.state);
  const state: EvidenceState = states.includes('pending')
    ? 'pending'
    : stateOfRecord(issued) === 'failed' || refunded?.status === 'FAILED'
      ? 'failed'
      : 'confirmed';
  const latest = [...steps].reverse().find((step) => step.at)?.at ?? null;

  const proves =
    state === 'pending'
      ? WAITING
      : stateOfRecord(issued) === 'failed'
        ? 'Issuing it never reached the public ledger, so the member never held this voucher and nothing was charged.'
        : refunded?.status === 'FAILED'
          ? "OctaP refunded this voucher, but the public ledger didn't record the refund, so the two now differ. Contact OctaP support with this page."
          : `${LEDGER_PROMISE} The member's own account on the ledger holds this voucher under the terms frozen when it went live, and records every use and refund.`;

  const terms: LedgerId[] = ledger.termsObjectId
    ? [{ label: 'Frozen terms', id: ledger.termsObjectId, kind: 'object' }]
    : [];
  const account: LedgerId[] = ledger.creditAccountId
    ? [{ label: "Member's ledger account", id: ledger.creditAccountId, kind: 'object' }]
    : [];
  const writes = [
    ...transactionId(paid ? 'Claim transaction' : 'Grant transaction', issued.digest),
    ...transactionId('Use transaction', used?.digest ?? null),
    ...transactionId('Refund transaction', refunded?.digest ?? null),
  ];

  return {
    subject: "Member's voucher",
    state,
    happened: `${owned.memberName ?? 'The member'} ${
      refunded?.status === 'CONFIRMED'
        ? 'was refunded'
        : used?.status === 'CONFIRMED'
          ? 'used'
          : 'holds'
    } “${owned.voucherTitle}”`,
    context: `Serial ${owned.serialCode}`,
    proves,
    status: writeStatus(state, latest),
    at: latest,
    steps,
    receipt: [
      { label: 'Voucher', value: owned.voucherTitle },
      { label: 'Serial', value: owned.serialCode },
      ...(owned.memberName ? [{ label: 'Member', value: owned.memberName }] : []),
      // Why the business gave it (a gift from the console, or a reissue). OctaP keeps it on the
      // copy; it never goes on the ledger, so the label says so.
      ...(ledger.reason ? [{ label: 'Reason, kept by OctaP', value: ledger.reason }] : []),
      ...steps
        .filter((step) => step.at)
        .map((step) => ({ label: step.label, value: formatWhen(step.at!) })),
    ],
    ids: [...writes, ...account, ...terms],
    explorer: writes[0] ?? account[0] ?? null,
    voucher: {
      stamp:
        refunded?.status === 'CONFIRMED'
          ? 'Refunded'
          : used?.status === 'CONFIRMED'
            ? 'Used'
            : undefined,
      price: paid ? points(owned.pointsCost!) : 'Free',
      ...owned.face,
      title: owned.voucherTitle,
      serial: owned.serialCode,
    },
    parties: {
      from: storeParty(context, 'Issued the voucher'),
      to: memberParty(
        { ...context, memberName: owned.memberName ?? context.memberName },
        'Holds it on their own ledger account',
      ),
      moved: paid ? `Claimed for ${points(owned.pointsCost!)}` : 'Given for free',
    },
  };
}

/* ------------------------------------------------------------------ Program rules */

const percent = (bps: number) =>
  `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(bps / 100)}%`;
const DAY_MS = 86_400_000;
const days = (ms: number) => `${numbers.format(Math.round(ms / DAY_MS))} days`;

/** The program's rules: which published version applies right now, and since when? */
export function programEvidence(
  program: ConsoleLedgerProgramResponse,
  context: EvidenceContext = {},
): Evidence {
  const state = programState(program);
  const policy = program.policy;
  const rules = `members earn ${percent(program.earnBps)} of each purchase in points, and points last ${days(program.expiryMs)}`;
  const ids: LedgerId[] = [
    ...(policy
      ? [{ label: 'Published rules', id: policy.policyVersionId, kind: 'object' as const }]
      : []),
    ...transactionId('Publishing transaction', policy?.publishedDigest ?? null),
    { label: 'Loyalty program', id: program.programControlId, kind: 'object' },
  ];
  return {
    subject: 'Loyalty program rules',
    state,
    happened: policy ? `Rules version ${policy.version}: ${rules}` : `Current rules: ${rules}`,
    context: policy?.publishedAt ? `In force since ${formatWhen(policy.publishedAt)}` : undefined,
    proves:
      state === 'matches'
        ? `These rules are published on a public ledger as version ${policy!.version}. They can't be edited in place: a change publishes a new version, so anyone can see which rules applied when.`
        : state === 'mismatch'
          ? 'The rules OctaP applies differ from the version published on the public ledger. Contact OctaP support with this page.'
          : "The public ledger couldn't be reached just now, so the rules weren't checked. This says nothing about the rules themselves.",
    status:
      state === 'unavailable'
        ? 'Not checked just now.'
        : policy?.publishedAt
          ? `Published on the ledger on ${formatWhen(policy.publishedAt)}.`
          : 'Published on the ledger.',
    at: policy?.publishedAt ?? null,
    steps: [
      { label: 'Program set up', state: 'confirmed', at: program.provisionedAt },
      ...(policy
        ? [
            {
              label: `Rules version ${policy.version} published`,
              state: 'confirmed' as const,
              at: policy.publishedAt,
            },
          ]
        : []),
    ],
    receipt: [
      { label: 'Earn rate', value: percent(policy?.earnBps ?? program.earnBps) },
      { label: 'Points last', value: days(policy?.expiryMs ?? program.expiryMs) },
      ...(policy ? [{ label: 'Version', value: String(policy.version) }] : []),
      ...(policy?.publishedAt
        ? [{ label: 'Published', value: formatWhen(policy.publishedAt) }]
        : []),
    ],
    ids,
    explorer: ids.find((id) => id.kind === 'transaction') ?? ids[0] ?? null,
    parties: {
      from: storeParty(
        context,
        policy ? `Runs the program, rules version ${policy.version}` : 'Runs the program',
      ),
    },
  };
}

/* ------------------------------------------------------------------ Issuance budget */

/** A top-up of the budget: did the ledger's budget really grow? */
export function topUpEvidence(topUp: IssuanceBudgetTopUp, context: EvidenceContext = {}): Evidence {
  const state = stateOfRecord(topUp.ledger);
  const amount = points(topUp.amount);
  return {
    subject: 'Budget top-up',
    state,
    happened: `${amount} added to the points budget`,
    proves:
      state === 'confirmed'
        ? `${LEDGER_PROMISE} The program's budget on the ledger grew by ${amount}.`
        : state === 'pending'
          ? WAITING
          : 'This never reached the public ledger, so the budget did not grow.',
    status: writeStatus(state, topUp.ledger.confirmedAt),
    at: topUp.ledger.confirmedAt,
    steps: [
      { label: 'Requested', state: 'confirmed', at: topUp.createdAt },
      stepOf('Added on the ledger', topUp.ledger),
    ],
    receipt: [
      { label: 'Points added', value: numbers.format(topUp.amount) },
      { label: 'Requested', value: formatWhen(topUp.createdAt) },
      ...(topUp.ledger.confirmedAt
        ? [
            { label: 'Added on the ledger', value: formatWhen(topUp.ledger.confirmedAt) },
            {
              label: 'Confirmed within',
              value: confirmedWithin(topUp.createdAt, topUp.ledger.confirmedAt),
            },
          ]
        : []),
    ],
    ids: transactionId('Top-up transaction', topUp.ledger.digest),
    explorer: topUp.ledger.digest
      ? transactionId('Top-up transaction', topUp.ledger.digest)[0]
      : null,
    figure: { value: `+${numbers.format(topUp.amount)}`, unit: 'points', direction: 'in' },
    parties: {
      from: { role: 'octap', name: 'OctaP', detail: 'Wrote the top-up to the ledger' },
      to: storeParty(context, 'Points budget'),
      moved: amount,
    },
  };
}

/**
 * The issuance budget: how many points may the program issue in total, and how much is left?
 * Read live from the ledger, the only place it exists. The cap is OctaP's own setting and never
 * reaches the ledger, so it isn't shown here as evidence.
 */
export function budgetEvidence(
  budget: ConsoleIssuanceBudgetReadResponse,
  context: EvidenceContext = {},
): Evidence {
  const ids: LedgerId[] = budget.shards.map((shard, index) => ({
    label: budget.shards.length > 1 ? `Budget part ${index + 1}` : 'Budget',
    id: shard.shardId,
    kind: 'object',
  }));
  const topUps = [...budget.recentTopUps].reverse();
  return {
    subject: 'Points budget',
    state: 'confirmed',
    happened: `Out of ${points(budget.capacity)} allowed in total`,
    proves:
      "The program's points budget lives on a public ledger. Every point earned is taken from it, and when it runs out earning stops: neither the store nor OctaP can issue points beyond it.",
    status: `Read from the ledger on ${formatWhen(budget.observedAt)}.`,
    at: budget.observedAt,
    steps: [
      { label: `Started with ${points(budget.initialBudget)}`, state: 'confirmed', at: null },
      ...topUps.map((topUp) => stepOf(`${points(topUp.amount)} added`, topUp.ledger)),
    ],
    receipt: [
      { label: 'Left to issue', value: numbers.format(budget.remaining) },
      { label: 'Allowed in total', value: numbers.format(budget.capacity) },
      { label: 'Read on', value: formatWhen(budget.observedAt) },
    ],
    ids: [
      ...ids,
      ...topUps.flatMap((topUp) =>
        transactionId(`Top-up of ${points(topUp.amount)}`, topUp.ledger.digest),
      ),
    ],
    explorer: ids[0] ?? null,
    figure: {
      value: numbers.format(budget.remaining),
      unit: 'points left to issue',
      direction: 'none',
    },
    parties: {
      from: storeParty(
        context,
        `Points budget, ${budget.shards.length} ${budget.shards.length === 1 ? 'part' : 'parts'} on the ledger`,
      ),
    },
  };
}

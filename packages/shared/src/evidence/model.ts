/**
 * On-chain evidence, the part both portals share: what a ledger record proves, in plain
 * words, and how sure we are of it. Core decides each record's state (`LedgerRecord`); this file
 * only puts it into words, so every screen says the same thing the same way.
 *
 * One `Evidence` always answers four questions, in this order: what happened, what this proves,
 * its state and when it was confirmed, and how to check it yourself. Ledger identifiers only
 * appear in `ids`, which the view keeps under "Details".
 *
 * Plain functions with no React, so `node --test` can check them.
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
  TransactionNow,
  VoucherOwnershipStatus,
  VoucherPublishStatus,
} from '@octap/internal-sdk';
import { dateFormat, fmt, numberFormat, t } from '../i18n';

export type { LedgerRecord, TransactionNow };

/**
 * What a pending write waits for (`LedgerRecord.waiting`, Core #295). Spelled out here: the
 * generated SDK types each `reason` as a plain string.
 */
export type LedgerWaiting =
  | { reason: 'CUSTOMER'; since: string; confirmBy: string | null; releasableFrom: string }
  | { reason: 'QUEUED' | 'SENT' | 'CHECKING'; since: string }
  | { reason: 'BUDGET'; since: string; until: string };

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

/** `sealed` is verification's own navy: green stays for lifecycle states (Active, Confirmed). */
export type EvidenceTone = 'sealed' | 'success' | 'info' | 'error' | 'warning' | 'neutral';

/** Each state's words. A state is never told by colour alone: the label always goes with it. */
export const EVIDENCE_STATES: Record<
  EvidenceState,
  { label: string; tone: EvidenceTone; proven: boolean }
> = {
  confirmed: {
    get label() {
      return t('evidence.model.verified');
    },

    tone: 'sealed',
    proven: true,
  },
  matches: {
    get label() {
      return t('evidence.model.verified');
    },

    tone: 'sealed',
    proven: true,
  },
  pending: {
    get label() {
      return t('evidence.model.verifying');
    },

    tone: 'neutral',
    proven: false,
  },
  failed: {
    get label() {
      return t('evidence.model.notVerified');
    },

    tone: 'error',
    proven: false,
  },
  mismatch: {
    get label() {
      return t('evidence.model.notVerified');
    },

    tone: 'error',
    proven: false,
  },
  unavailable: {
    get label() {
      return t('evidence.model.cantVerifyNow');
    },

    tone: 'warning',
    proven: false,
  },
  sandbox: {
    get label() {
      return t('evidence.model.testData');
    },

    tone: 'neutral',
    proven: false,
  },
};

/** The promise behind every confirmed record. */
export const ledgerPromise = () => t('evidence.model.verifiedNeitherTheStoreNorOctap');

/** Said while a record is being verified. The view updates by itself when it is. */
const waiting = () => t('evidence.model.notVerifiedYetThisPageUpdates');

const sandbox = () => t('evidence.model.madeWithASandboxKeyFor');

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

const points = (amount: number) =>
  t('evidence.model.pointsCount', { count: amount, amount: numberFormat().format(amount) });

/** A time as the evidence view shows it, in the viewer's own time zone. */
export const formatWhen = (iso: string) =>
  dateFormat({ dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

/** How long the ledger took to accept something, in words: "under a minute", "3 minutes". */
export function confirmedWithin(from: string, to: string): string {
  const minutes = Math.round((Date.parse(to) - Date.parse(from)) / 60_000);
  if (minutes < 1) return t('evidence.model.underAMinute');
  if (minutes < 120) return t('evidence.model.nMinutes', { count: minutes, n: minutes });
  const hours = Math.round(minutes / 60);
  return t('evidence.model.nHours', { count: hours, n: hours });
}

const memberParty = (context: EvidenceContext, detail: string): EvidenceParty => ({
  role: 'member',
  name: context.memberName || t('evidence.model.theMember'),
  detail,
});
const storeParty = (context: EvidenceContext, detail: string): EvidenceParty => ({
  role: 'store',
  name: context.storeName || t('evidence.model.theStore'),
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
        label: t('evidence.model.budgetRanOut'),
        detail: t('evidence.model.theProgramsPointsBudgetRanOut'),
      };
    case 'REJECTED':
      return {
        label: t('evidence.model.refused'),
        detail:
          tx.transactionType === 'EARN'
            ? t('evidence.model.thesePointsWereRefusedSendThe')
            : t('evidence.model.theCustomersSignedSpendWasRefused'),
      };
    case 'NOT_SIGNED':
      return {
        label: t('evidence.model.notApprovedInTime'),
        detail: t('evidence.model.theCustomerDidntApproveItIn'),
      };
    case 'CANCELLED':
      return {
        label: t('evidence.model.cancelled'),
        // An earn is cancelled while it waits for budget (a reversal); a spend, before the customer approved it.
        detail:
          tx.transactionType === 'EARN'
            ? t('evidence.model.cancelledWhileWaitingForBudget')
            : t('evidence.model.cancelledBeforeTheCustomerApproved'),
      };
    default:
      return {
        label: t('evidence.model.reasonNotRecorded'),
        detail: t('evidence.model.octapHasNoReasonRecordedFor'),
      };
  }
}

/**
 * What a pending write waits for, from Core (`LedgerRecord.waiting`): a short label for a list and
 * a sentence that says what happens next and when. Null when Core doesn't say (it isn't pending, or
 * it was recorded before Core kept its command). Trace, Transactions, the member page, the request
 * log and the audit log all use these words.
 */
export function waitingReason(
  record: LedgerRecord['waiting'] | LedgerWaiting | null | undefined,
  now = Date.now(),
): { label: string; detail: string } | null {
  if (!record) return null;
  // Core sends one of these shapes; anything else (a newer reason) says nothing rather than guess.
  const waiting = record as LedgerWaiting;
  switch (waiting.reason) {
    case 'CUSTOMER': {
      const releasableFrom = formatWhen(waiting.releasableFrom);
      const detail = !waiting.confirmBy
        ? t('evidence.model.theCustomerHasntApprovedNoTime', { releasableFrom })
        : Date.parse(waiting.confirmBy) > now
          ? t('evidence.model.theCustomerHasntApprovedYet', {
              confirmBy: formatWhen(waiting.confirmBy),
              releasableFrom,
            })
          : t('evidence.model.theCustomerCanNoLongerApprove', { releasableFrom });
      return { label: t('evidence.model.waitingForTheCustomer'), detail };
    }
    case 'QUEUED':
      return {
        label: t('evidence.model.waitingToBeSent'),
        detail: t('evidence.model.acceptedAndSentWithinSeconds', {
          since: formatWhen(waiting.since),
        }),
      };
    case 'SENT':
      return {
        label: t('evidence.model.sentWaitingForConfirmation'),
        detail: t('evidence.model.sentUsuallyConfirmedWithinSeconds', {
          since: formatWhen(waiting.since),
        }),
      };
    case 'CHECKING':
      return {
        label: t('evidence.model.checkingTheResult'),
        detail: t('evidence.model.theAnswerWasLostOctapChecks'),
      };
    case 'BUDGET':
      return {
        label: t('evidence.model.waitingForBudget'),
        detail: t('evidence.model.theBudgetCantCoverItYet', { until: formatWhen(waiting.until) }),
      };
    default:
      return null;
  }
}

/**
 * What a pending transaction in a list waits for. Left out while it waits for budget: its status
 * badge ("Awaiting budget") already says so.
 */
export function pendingReason(
  tx: Pick<LoyaltyTransactionDto, 'status' | 'ledger'>,
  now = Date.now(),
): { label: string; detail: string } | null {
  if (tx.status === 'AWAITING_BUDGET' || tx.ledger?.status !== 'PENDING') return null;
  return waitingReason(tx.ledger.waiting, now);
}

/**
 * A points transaction as it stands now, next to the request or the audit row that made it: why it
 * failed, or what it waits for. Null once it is settled without a story to tell (confirmed).
 */
export function transactionNowReason(
  now: TransactionNow | null | undefined,
  at = Date.now(),
): { label: string; detail: string; failed: boolean } | null {
  if (!now) return null;
  const failure = failureReason(now);
  if (failure) return { ...failure, failed: true };
  const waiting = waitingReason(now.waiting, at);
  return waiting && { ...waiting, failed: false };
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
    return at
      ? t('evidence.model.verifiedOnAt', {
          at: formatWhen(at),
        })
      : t('evidence.model.verified2');
  if (state === 'pending') return t('evidence.model.verifying');
  if (state === 'failed') return t('evidence.model.notVerified2');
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
  get EARN() {
    return t('evidence.model.pointsEarned');
  },
  get REDEEM() {
    return t('evidence.model.pointsRedeemed');
  },
  get REVERSAL() {
    return t('evidence.model.pointsGivenBack');
  },
  get EXPIRY() {
    return t('evidence.model.pointsExpired');
  },
  get TRANSFER() {
    return t('evidence.model.pointsMoved');
  },
  get ADJUSTMENT() {
    return t('evidence.model.pointsAdjusted');
  },
};

/**
 * Why an earn got extra points: the boost and level as text, such as "2.5x · Gold", and the campaign
 * that added to it, or `null` for none.
 * `multiplierBps` is the whole boost (10000 is 1x). The level is the member's level at the time.
 * Shown on the transactions page and in an earn's evidence, since the ledger names the level.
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
  const howMany = amount === null ? t('evidence.model.points') : points(amount);
  const order = tx.receiptReference;
  const reversedType = (tx.metadata as { reversedTransactionType?: string } | null | undefined)
    ?.reversedTransactionType;
  const happened =
    tx.transactionType === 'EARN'
      ? order
        ? t('evidence.model.earnedForOrder', { howMany, order })
        : t('evidence.model.earned', { howMany })
      : tx.transactionType === 'REDEEM'
        ? order
          ? t('evidence.model.redeemedForOrder', { howMany, order })
          : t('evidence.model.redeemed', { howMany })
        : tx.transactionType === 'REVERSAL'
          ? reversedType === 'EARN'
            ? t('evidence.model.howmanyTakenBackFromAnEarlier', {
                howMany: howMany,
              })
            : t('evidence.model.howmanyGivenBackFromAnEarlier', {
                howMany: howMany,
              })
          : `${TX_SUBJECT[tx.transactionType]}: ${howMany}`;
  const record = tx.ledger;
  const at = record?.confirmedAt ?? null;
  // Points reach the member on an earn, or when a redemption is given back.
  const toMember =
    tx.transactionType === 'EARN' || (tx.transactionType === 'REVERSAL' && reversedType !== 'EARN');
  const moves = ['EARN', 'REDEEM', 'REVERSAL'].includes(tx.transactionType);
  const member = memberParty(context, t('evidence.model.theirOwnAccount'));
  const store = storeParty(context, t('evidence.model.pointsBudget'));

  const proves =
    state === 'sandbox'
      ? sandbox()
      : state === 'pending'
        ? waiting()
        : state === 'failed'
          ? [
              tx.transactionType === 'EARN'
                ? t('evidence.model.notVerifiedSoNothingChangedThe')
                : tx.transactionType === 'REDEEM'
                  ? t('evidence.model.notVerifiedSoNothingWasCharged')
                  : t('evidence.model.octapGaveThesePointsBackBut'),
              failureReason(tx)?.detail,
            ]
              .filter(Boolean)
              .join(' ')
          : `${ledgerPromise()} ${
              tx.transactionType === 'EARN'
                ? t('evidence.model.theMembersOwnAccountReceivedThese', {
                    value: howMany.toLowerCase(),
                  })
                : tx.transactionType === 'REDEEM'
                  ? t('evidence.model.theseValueLeftTheMembersOwn', {
                      value: howMany.toLowerCase(),
                    })
                  : t('evidence.model.theMembersOwnAccountShowsThe')
            }`;

  return {
    subject: TX_SUBJECT[tx.transactionType],
    state,
    happened,
    proves,
    status: state === 'sandbox' ? t('evidence.model.testDataOnly') : writeStatus(state, at),
    at,
    steps:
      record && state !== 'sandbox'
        ? [
            { label: t('evidence.model.recordedByOctap'), state: 'confirmed', at: tx.createdAt },
            stepOf(t('evidence.model.verified'), record),
          ]
        : [],
    receipt: [
      ...(context.memberName
        ? [{ label: t('evidence.model.member'), value: context.memberName }]
        : []),
      ...(amount !== null
        ? [{ label: t('evidence.model.points'), value: numberFormat().format(amount) }]
        : []),
      ...(tx.transactionType === 'EARN' && extraPointsLabel(tx)
        ? [{ label: t('evidence.model.extraPoints'), value: extraPointsLabel(tx)! }]
        : []),
      ...(tx.receiptReference
        ? [{ label: t('evidence.model.order'), value: tx.receiptReference }]
        : []),
      ...(tx.purchaseAmount
        ? [{ label: t('evidence.model.purchase'), value: fmt.vnd(tx.purchaseAmount) }]
        : []),
      { label: t('evidence.model.recordedByOctap'), value: formatWhen(tx.createdAt) },
      ...(at
        ? [
            { label: t('evidence.model.verified'), value: formatWhen(at) },
            { label: t('evidence.model.verifiedWithin'), value: confirmedWithin(tx.createdAt, at) },
          ]
        : []),
    ],
    ids: transactionId(t('evidence.model.suiTransaction'), record?.digest ?? null),
    explorer: record?.digest
      ? transactionId(t('evidence.model.suiTransaction'), record.digest)[0]
      : null,
    figure:
      amount === null
        ? undefined
        : {
            value: `${toMember ? '+' : '−'}${numberFormat().format(amount)}`,
            unit: t('evidence.model.unitPoints', { count: amount }),
            direction: toMember ? 'in' : 'out',
          },
    parties: moves
      ? {
          from: toMember ? store : member,
          to: toMember ? member : store,
          moved:
            state === 'failed'
              ? t('evidence.model.nothingMoved')
              : state === 'pending'
                ? t('evidence.model.onTheWay')
                : amount === null
                  ? undefined
                  : points(amount),
        }
      : { from: member },
  };
}

/* ------------------------------------------------------------------ Member balance */

/** A member's balance: is it the same as the member's own account on chain? */
export function balanceEvidence(
  check: ConsoleLedgerReconciliationResponse,
  context: EvidenceContext = {},
): Evidence {
  const state = balanceState(check);
  const recorded = points(check.recordedBalance);
  const account: LedgerId[] = check.creditAccountId
    ? [{ label: t('evidence.model.membersSuiAccount'), id: check.creditAccountId, kind: 'object' }]
    : [];
  const proves =
    state === 'matches'
      ? check.creditAccountId
        ? t('evidence.model.theMembersOwnAccountHoldsExactly', {
            recorded: recorded,
          })
        : t('evidence.model.theMemberHasntEarnedYetBoth')
      : state === 'mismatch'
        ? t('evidence.model.octapShowsRecordedButTheMembers', {
            recorded: recorded,
            value: points(check.ledgerBalance ?? 0),
          })
        : state === 'pending'
          ? t('evidence.model.somePointsAreStillBeingVerified')
          : t('evidence.model.couldntVerifyJustNowThisSays');

  return {
    subject: t('evidence.model.memberBalance'),
    state,
    happened:
      state === 'matches'
        ? t('evidence.model.theBalanceIsVerified')
        : state === 'mismatch'
          ? t('evidence.model.theBalanceDoesntMatch')
          : state === 'pending'
            ? t('evidence.model.somePointsAreStillBeingVerified2')
            : t('evidence.model.theBalanceWasNotCheckedJust'),
    proves,
    status:
      state === 'unavailable'
        ? t('evidence.model.triedOnCheckedat', {
            checkedAt: formatWhen(check.checkedAt),
          })
        : t('evidence.model.verifiedOnCheckedat', {
            checkedAt: formatWhen(check.checkedAt),
          }),
    at: check.checkedAt,
    steps: [],
    receipt: [
      {
        label: t('evidence.model.balanceInOctap'),
        value: numberFormat().format(check.recordedBalance),
      },
      ...(check.ledgerBalance !== null
        ? [
            {
              label: t('evidence.model.balanceInTheMembersAccount'),
              value: numberFormat().format(check.ledgerBalance),
            },
          ]
        : []),
      ...(check.difference
        ? [
            {
              label: t('evidence.model.difference'),
              value: numberFormat().format(check.difference),
            },
          ]
        : []),
      { label: t('evidence.model.checked'), value: formatWhen(check.checkedAt) },
    ],
    ids: account,
    explorer: account[0] ?? null,
    figure: {
      value: numberFormat().format(check.recordedBalance),
      unit: t('evidence.model.unitPoints', { count: check.recordedBalance }),
      direction: 'none',
    },
    parties: {
      from: memberParty(
        context,
        check.creditAccountId
          ? t('evidence.model.holdsTheBalanceInTheirOwn')
          : t('evidence.model.noAccountYet'),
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
    ? [{ label: t('evidence.model.termsObjectOnSui'), id: ledger.termsObjectId, kind: 'object' }]
    : [];
  const ids = [...terms, ...transactionId(t('evidence.model.suiTransaction'), record.digest)];
  return {
    subject: t('evidence.model.voucherTerms'),
    state,
    happened:
      state === 'failed'
        ? t('evidence.model.titleCouldNotGoLive', {
            title: voucher.title,
          })
        : t('evidence.model.titleWentLiveWithTheseTerms', {
            title: voucher.title,
          }),
    proves:
      state === 'confirmed'
        ? t('evidence.model.theseTermsWereLockedWhenThe')
        : state === 'pending'
          ? t('evidence.model.waitingTheVoucherGoesLiveOnce', {
              WAITING: waiting(),
            })
          : t('evidence.model.theTermsWereNotVerifiedSo'),
    status: writeStatus(state, record.confirmedAt),
    at: record.confirmedAt,
    steps: [stepOf(t('evidence.model.termsLocked'), record)],
    receipt: [
      ...(voucher.terms ?? []),
      ...(record.confirmedAt
        ? [{ label: t('evidence.model.locked'), value: formatWhen(record.confirmedAt) }]
        : []),
    ],
    ids,
    explorer: terms[0] ?? ids[0] ?? null,
    voucher: voucher.face && { title: voucher.title, ...voucher.face },
    parties: { from: storeParty(context, t('evidence.model.issuedTheVoucherAndSetIts')) },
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
    stepOf(
      paid
        ? t('evidence.model.claimedForValue', {
            value: points(owned.pointsCost!),
          })
        : t('evidence.model.givenForFree'),
      issued,
    ),
    ...(used
      ? [
          stepOf(
            t('evidence.model.used'),
            used,
            used.status === 'FAILED' ? t('evidence.model.thisUseDidntGoThroughThe') : undefined,
          ),
        ]
      : []),
    ...(refunded ? [stepOf(t('evidence.model.refunded'), refunded)] : []),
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
      ? waiting()
      : stateOfRecord(issued) === 'failed'
        ? t('evidence.model.notVerifiedSoTheMemberNever')
        : refunded?.status === 'FAILED'
          ? t('evidence.model.octapRefundedThisVoucherButThe')
          : t('evidence.model.theMemberHoldsThisVoucherUnder');

  const terms: LedgerId[] = ledger.termsObjectId
    ? [{ label: t('evidence.model.termsObjectOnSui'), id: ledger.termsObjectId, kind: 'object' }]
    : [];
  const account: LedgerId[] = ledger.creditAccountId
    ? [{ label: t('evidence.model.membersSuiAccount'), id: ledger.creditAccountId, kind: 'object' }]
    : [];
  const writes = [
    ...transactionId(
      paid ? t('evidence.model.claimTransaction') : t('evidence.model.grantTransaction'),
      issued.digest,
    ),
    ...transactionId(t('evidence.model.useTransaction'), used?.digest ?? null),
    ...transactionId(t('evidence.model.refundTransaction'), refunded?.digest ?? null),
  ];

  return {
    subject: t('evidence.model.membersVoucher'),
    state,
    happened: t(
      refunded?.status === 'CONFIRMED'
        ? 'evidence.model.memberWasRefunded'
        : used?.status === 'CONFIRMED'
          ? 'evidence.model.memberUsed'
          : 'evidence.model.memberHolds',
      { member: owned.memberName ?? t('evidence.model.theMember'), title: owned.voucherTitle },
    ),
    context: t('evidence.model.serialSerialcode', {
      serialCode: owned.serialCode,
    }),
    proves,
    status: writeStatus(state, latest),
    at: latest,
    steps,
    receipt: [
      { label: t('evidence.model.voucher'), value: owned.voucherTitle },
      { label: t('evidence.model.serial'), value: owned.serialCode },
      ...(owned.memberName ? [{ label: t('evidence.model.member'), value: owned.memberName }] : []),
      // Why the business gave it (a gift from the console, or a reissue). OctaP keeps it on the
      // copy; it never goes on chain.
      ...(ledger.reason ? [{ label: t('evidence.model.reason'), value: ledger.reason }] : []),
      ...steps
        .filter((step) => step.at)
        .map((step) => ({ label: step.label, value: formatWhen(step.at!) })),
    ],
    ids: [...writes, ...account, ...terms],
    explorer: writes[0] ?? account[0] ?? null,
    voucher: {
      stamp:
        refunded?.status === 'CONFIRMED'
          ? t('evidence.model.refunded')
          : used?.status === 'CONFIRMED'
            ? t('evidence.model.used')
            : undefined,
      price: paid ? points(owned.pointsCost!) : t('evidence.model.free'),
      ...owned.face,
      title: owned.voucherTitle,
      serial: owned.serialCode,
    },
    parties: {
      from: storeParty(context, t('evidence.model.issuedTheVoucher')),
      to: memberParty(
        { ...context, memberName: owned.memberName ?? context.memberName },
        t('evidence.model.holdsItInTheirOwnAccount'),
      ),
      moved: paid
        ? t('evidence.model.claimedForValue', {
            value: points(owned.pointsCost!),
          })
        : t('evidence.model.givenForFree'),
    },
  };
}

/* ------------------------------------------------------------------ Program rules */

const percent = (bps: number) => `${numberFormat({ maximumFractionDigits: 2 }).format(bps / 100)}%`;
const DAY_MS = 86_400_000;
const days = (ms: number) => {
  const count = Math.round(ms / DAY_MS);
  return t('evidence.model.daysCount', { count, amount: numberFormat().format(count) });
};

/** The program's rules: which published version applies right now, and since when? */
export function programEvidence(
  program: ConsoleLedgerProgramResponse,
  context: EvidenceContext = {},
): Evidence {
  const state = programState(program);
  const policy = program.policy;
  const rules = t('evidence.model.membersEarnEarnbpsOfEachPurchase', {
    earnBps: percent(program.earnBps),
    expiryMs: days(program.expiryMs),
  });
  const ids: LedgerId[] = [
    ...(policy
      ? [
          {
            label: t('evidence.model.publishedRules'),
            id: policy.policyVersionId,
            kind: 'object' as const,
          },
        ]
      : []),
    ...transactionId(t('evidence.model.publishingTransaction'), policy?.publishedDigest ?? null),
    { label: t('evidence.model.loyaltyProgram'), id: program.programControlId, kind: 'object' },
  ];
  return {
    subject: t('evidence.model.loyaltyProgramRules'),
    state,
    happened: policy
      ? t('evidence.model.rulesVersionVersionRules', {
          version: policy.version,
          rules: rules,
        })
      : t('evidence.model.currentRulesRules', {
          rules: rules,
        }),
    context: policy?.publishedAt
      ? t('evidence.model.inForceSincePublishedat', {
          publishedAt: formatWhen(policy.publishedAt),
        })
      : undefined,
    proves:
      state === 'matches'
        ? t('evidence.model.versionVersionIsVerifiedAChange', {
            version: policy!.version,
          })
        : state === 'mismatch'
          ? t('evidence.model.theRulesOctapAppliesDifferFrom')
          : t('evidence.model.couldntVerifyJustNowThisSays2'),
    status:
      state === 'unavailable'
        ? t('evidence.model.notCheckedJustNow')
        : policy?.publishedAt
          ? t('evidence.model.verifiedOnPublishedat', {
              publishedAt: formatWhen(policy.publishedAt),
            })
          : t('evidence.model.verified2'),
    at: policy?.publishedAt ?? null,
    steps: [
      { label: t('evidence.model.programSetUp'), state: 'confirmed', at: program.provisionedAt },
      ...(policy
        ? [
            {
              label: t('evidence.model.rulesVersionVersionPublished', {
                version: policy.version,
              }),
              state: 'confirmed' as const,
              at: policy.publishedAt,
            },
          ]
        : []),
    ],
    receipt: [
      { label: t('evidence.model.earnRate'), value: percent(policy?.earnBps ?? program.earnBps) },
      { label: t('evidence.model.pointsLast'), value: days(policy?.expiryMs ?? program.expiryMs) },
      ...(policy ? [{ label: t('evidence.model.version'), value: String(policy.version) }] : []),
      ...(policy?.publishedAt
        ? [{ label: t('evidence.model.published'), value: formatWhen(policy.publishedAt) }]
        : []),
    ],
    ids,
    explorer: ids.find((id) => id.kind === 'transaction') ?? ids[0] ?? null,
    parties: {
      from: storeParty(
        context,
        policy
          ? t('evidence.model.runsTheProgramRulesVersionVersion', {
              version: policy.version,
            })
          : t('evidence.model.runsTheProgram'),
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
    subject: t('evidence.model.budgetTopUp'),
    state,
    happened: t('evidence.model.amountAddedToThePointsBudget', {
      amount: amount,
    }),
    proves:
      state === 'confirmed'
        ? t('evidence.model.theBudgetGrewByAmount', {
            amount: amount,
          })
        : state === 'pending'
          ? waiting()
          : t('evidence.model.notVerifiedSoTheBudgetDid'),
    status: writeStatus(state, topUp.ledger.confirmedAt),
    at: topUp.ledger.confirmedAt,
    steps: [
      { label: t('evidence.model.requested'), state: 'confirmed', at: topUp.createdAt },
      stepOf(t('evidence.model.verified'), topUp.ledger),
    ],
    receipt: [
      { label: t('evidence.model.pointsAdded'), value: numberFormat().format(topUp.amount) },
      { label: t('evidence.model.requested'), value: formatWhen(topUp.createdAt) },
      ...(topUp.ledger.confirmedAt
        ? [
            { label: t('evidence.model.verified'), value: formatWhen(topUp.ledger.confirmedAt) },
            {
              label: t('evidence.model.verifiedWithin'),
              value: confirmedWithin(topUp.createdAt, topUp.ledger.confirmedAt),
            },
          ]
        : []),
    ],
    ids: transactionId(t('evidence.model.topUpTransaction'), topUp.ledger.digest),
    explorer: topUp.ledger.digest
      ? transactionId(t('evidence.model.topUpTransaction'), topUp.ledger.digest)[0]
      : null,
    figure: {
      value: `+${numberFormat().format(topUp.amount)}`,
      unit: t('evidence.model.unitPoints', { count: topUp.amount }),
      direction: 'in',
    },
    parties: {
      from: { role: 'octap', name: 'OctaP', detail: t('evidence.model.recordedTheTopUp') },
      to: storeParty(context, t('evidence.model.pointsBudget')),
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
    label:
      budget.shards.length > 1
        ? t('evidence.model.budgetPartValue', {
            value: index + 1,
          })
        : t('evidence.model.budget'),
    id: shard.shardId,
    kind: 'object',
  }));
  const topUps = [...budget.recentTopUps].reverse();
  return {
    subject: t('evidence.model.pointsBudget'),
    state: 'confirmed',
    happened: t('evidence.model.outOfCapacityAllowedInTotal', {
      capacity: points(budget.capacity),
    }),
    proves: t('evidence.model.everyPointEarnedComesOutOf'),
    status: t('evidence.model.verifiedOnObservedat', {
      observedAt: formatWhen(budget.observedAt),
    }),
    at: budget.observedAt,
    steps: [
      {
        label: t('evidence.model.startedWithInitialbudget', {
          initialBudget: points(budget.initialBudget),
        }),
        state: 'confirmed',
        at: null,
      },
      ...topUps.map((topUp) =>
        stepOf(t('evidence.model.pointsAdded', { points: points(topUp.amount) }), topUp.ledger),
      ),
    ],
    receipt: [
      { label: t('evidence.model.leftToIssue'), value: numberFormat().format(budget.remaining) },
      { label: t('evidence.model.allowedInTotal'), value: numberFormat().format(budget.capacity) },
      { label: t('evidence.model.readOn'), value: formatWhen(budget.observedAt) },
    ],
    ids: [
      ...ids,
      ...topUps.flatMap((topUp) =>
        transactionId(
          t('evidence.model.topUpOfAmount', {
            amount: points(topUp.amount),
          }),
          topUp.ledger.digest,
        ),
      ),
    ],
    explorer: ids[0] ?? null,
    figure: {
      value: numberFormat().format(budget.remaining),
      unit: t('evidence.model.pointsLeftToIssue'),
      direction: 'none',
    },
    parties: {
      from: storeParty(
        context,
        t('evidence.model.pointsBudgetParts', { count: budget.shards.length }),
      ),
    },
  };
}

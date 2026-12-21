import { dateFormat, numberFormat, t } from '@octap/shared/i18n';
import type { LoyaltyTransactionDto } from '@octap/internal-sdk';
import type { LedgerWaiting } from '@octap/shared/evidence/model';
/**
 * Trace by one key (trust T-W4): one business fact followed from the API call that made it to the
 * chain and its webhooks, each step linked to its object. Core finds the fact
 * (`GET …/trace?key=`) and says why a step is missing. This module only turns its answer into
 * steps, and never guesses a state Core didn't give. No imports, so `node --test` can check it.
 */

/* ------------------------------------------------------------------ Core's answer */

export type TraceKeyKind =
  'requestId' | 'transactionId' | 'voucherCopyId' | 'serial' | 'digest' | 'orderReference';

export type TraceSubject =
  { type: 'transaction'; id: string } | { type: 'voucherCopy'; id: string; voucherId: string };

export type TraceRequestAbsent = 'CONSOLE' | 'MCP' | 'PORTAL' | 'WORKER' | 'EXPIRED' | 'NOT_LOGGED';

/** A team member who did a write; `label` is their name, never an email, null once the account is gone. */
export interface TraceActor {
  id: string;
  label: string | null;
}

/** The AI app behind a write made over MCP: its name as text, the tool it called, and the person. */
export interface TraceVia {
  clientName: string;
  tool: string;
  user: TraceActor;
}
export type TraceDeliveriesAbsent = 'NO_ENDPOINT';

/** The parts of a request-log row the trace shows. */
export interface TraceRequest {
  requestId: string;
  method: string;
  path: string;
  statusCode: number;
  latencyMs: number;
  credential: { id: string; name: string; keyPrefix: string };
  createdAt: string;
}

export interface TraceLedgerRecord {
  status: 'PENDING' | 'CONFIRMED' | 'FAILED';
  digest: string | null;
  confirmedAt: string | null;
  /** What a pending write waits for (Core #295). Absent from an older Core. */
  waiting?: LedgerWaiting | null;
}

/** One moment in a write's life (Core #298); `kind` is one of `TraceMomentKind`. */
export interface TraceMoment {
  kind: string;
  at: string;
  /** On `CANCELLED`: who cancelled it, `BUSINESS` or `CUSTOMER` (Core #299). */
  by?: string;
}

/** One write to the chain (an earn, a claim, a use…) and the API call that asked for it. */
export interface TraceWrite {
  step: string;
  /** What happened to it and when, oldest first (Core #298). Absent from an older Core. */
  timeline?: TraceMoment[];
  /** Null when there is nothing to verify for it (an expiry, a grant not queued yet). */
  record: TraceLedgerRecord | null;
  /** Why a failed points write failed (Core #295): `NOT_SIGNED` when the hold ran out. */
  failureCode?: LoyaltyTransactionDto['failureCode'];
  request: TraceRequest | null;
  requestAbsent: TraceRequestAbsent | null;
  /** Who did a console write (Core 0.6.9). Absent from an older Core. */
  actor?: TraceActor | null;
  /** The AI app, tool and person of a write made over MCP (Core 0.6.9). */
  via?: TraceVia | null;
  /** The key and request of an API call past the request log's 30 days (Core 0.6.8). */
  expiredRequest?: TraceExpiredRequest | null;
  /** The sealed day the write belongs to (Core 0.6.8); `sealedAbsent` says why there is none. */
  sealedIn?: TraceSealedIn | null;
  sealedAbsent?: TraceSealedAbsent | null;
}

/** An API call past the request log: which key made it, in which request, and when. */
export interface TraceExpiredRequest {
  requestId: string;
  credential: { id: string; name: string; keyPrefix: string };
  occurredAt: string;
}

/** The organization's evidence period (a UTC day) a write's chain confirmation falls in. */
export interface TraceSealedIn {
  periodId: string;
  periodStart: string;
  periodEnd: string;
  status: 'SEALING' | 'SEALED';
}

/**
 * Why a write has no sealed day: its chain write is not done yet (`NOT_CONFIRMED`), its day is not
 * sealed yet (`NOT_SEALED_YET`), or the sealed record does not hold it (`NOT_IN_LEDGER`).
 */
export type TraceSealedAbsent = 'NOT_CONFIRMED' | 'NOT_SEALED_YET' | 'NOT_IN_LEDGER';

export interface TraceTransaction {
  id: string;
  organizationEndUserId: string;
  transactionType: string;
  pointsAmount: number;
  status: string;
  receiptReference: string | null;
  createdAt: string;
}

export interface TraceVoucherCopy {
  id: string;
  voucherId: string;
  voucherTitle: string;
  serialCode: string;
  status: string;
  organizationEndUserId: string;
  claimedAt: string;
}

export interface TraceDelivery {
  id: string;
  endpointId: string;
  eventType: string;
  status: 'DELIVERED' | 'PENDING' | 'DEAD_LETTER';
  attemptCount: number;
  lastResponseStatus: number | null;
  createdAt: string;
}

export interface Trace {
  subject: TraceSubject;
  transaction: TraceTransaction | null;
  voucherCopy: TraceVoucherCopy | null;
  ledger: TraceWrite[];
  deliveries: TraceDelivery[];
  deliveriesAbsent: TraceDeliveriesAbsent | null;
}

export type TraceResult =
  | { status: 'NOT_FOUND'; key: string }
  | {
      status: 'CHOOSE';
      key: string;
      matchedAs: TraceKeyKind;
      choices: Array<{ subject: TraceSubject; at: string; summary: string }>;
    }
  | { status: 'FOUND'; key: string; matchedAs: TraceKeyKind; trace: Trace };

/* ------------------------------------------------------------------ The URL */

/** `?trace=<key>` opens the trace over whatever page is open (the contract with Request log links). */
export const TRACE_PARAM = 'trace';
/** As long as Core takes. */
export const TRACE_KEY_MAX = 200;

export function readTraceKey(params: URLSearchParams): string | null {
  const key = params.get(TRACE_PARAM)?.trim();
  return key && key.length <= TRACE_KEY_MAX ? key : null;
}

/** The page's search with the trace opened on `key`, or closed (`null`), its own params kept. */
export function traceSearch(search: string, key: string | null): string {
  const params = new URLSearchParams(search);
  if (key === null) params.delete(TRACE_PARAM);
  else params.set(TRACE_PARAM, key);
  const text = params.toString();
  return text ? `?${text}` : '';
}

/** The shortest query offered as a key: shorter ones are page or member names being typed. */
export const TRACE_HIT_MIN = 4;

/**
 * The top bar's "Trace" result for a query: the trace opened over the page that is open. `null`
 * while the query is too short or too long to be a key.
 */
export function traceHit(query: string, where: { pathname: string; search: string }) {
  const key = query.trim();
  if (key.length < TRACE_HIT_MIN || key.length > TRACE_KEY_MAX) return null;
  return {
    id: 'trace',
    title: t('trace.trace.traceKey', {
      key: key,
    }),
    subtitle: t('trace.trace.requestIdTransactionIdSerialDigest'),
    type: 'Trace',
    to: `${where.pathname}${traceSearch(where.search, key)}`,
  };
}

/**
 * What a webhook event's Trace follows: the member's voucher it is about, else its transaction.
 * Read from the payload's `data` (or the payload itself), as Core sends it. `null` for an event about
 * a voucher's terms, a level or the program, which no trace follows.
 */
export function traceKeyOfEvent(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const outer = payload as Record<string, unknown>;
  const data = (outer.data && typeof outer.data === 'object' ? outer.data : outer) as Record<
    string,
    unknown
  >;
  const text = (value: unknown) => (typeof value === 'string' && value ? value : null);
  return text(data.voucherOwnershipId) ?? text(data.transactionId);
}

/**
 * Whether a call in the request log can have left a trace: a live key's call that changed something
 * and was accepted. Sandbox keys (`octap_test_…`) never reach the chain, and a read or a refused call
 * recorded nothing.
 */
export function traceableCall(call: {
  method: string;
  statusCode: number;
  credential: { keyPrefix: string };
}): boolean {
  return (
    call.method.toUpperCase() !== 'GET' &&
    call.statusCode < 400 &&
    !call.credential.keyPrefix.startsWith('octap_test_')
  );
}

/* ------------------------------------------------------------------ Steps */

export type StepState = 'done' | 'pending' | 'failed' | 'absent';

/** What a step links to; the page makes each into a link to its own screen. */
export type TraceLink =
  | { type: 'request'; id: string }
  | { type: 'apiKey'; id: string }
  | { type: 'member'; id: string }
  | { type: 'memberTransactions'; id: string }
  | { type: 'voucherCopies'; id: string }
  | { type: 'suiTransaction'; id: string }
  | { type: 'delivery'; id: string }
  /** The sealed day on the Audit page (Owner only); `id` is the period's. */
  | { type: 'sealedDay'; id: string }
  /** What one API key wrote, on Transactions, past 30 days too. */
  | { type: 'keyTransactions'; id: string }
  /** This fact's rows in the audit history. */
  | { type: 'auditRows'; id: string; targetType: 'loyalty_transaction' | 'voucher_ownership' }
  /** One person's MCP tool calls, in MCP → Activity (Owner only); `id` is the user's. */
  | { type: 'mcpActivity'; id: string }
  /**
   * The console gives of one voucher (`id`) on a UTC day, by one person when Core names them.
   * Core files a give under the voucher, so the copy's own rows don't hold it.
   */
  | { type: 'voucherGives'; id: string; actorId: string | null; day: string };

/**
 * Links to Owner-only pages: a Business Developer reads the step in words without them. The audit
 * history is theirs too (role gaps), so its links stay.
 */
export const OWNER_ONLY_LINKS: ReadonlySet<TraceLink['type']> = new Set([
  'sealedDay',
  'mcpActivity',
]);

export interface TraceViewStep {
  state: StepState;
  /** Why the step has nothing (yet), in words, shown in place of its content. */
  absent?: string;
  /** What the step says when it has no richer content of its own. */
  note?: string;
  links: TraceLink[];
}

export interface TraceView {
  /** What OctaP recorded: the transaction or the member's voucher. */
  recorded: TraceViewStep;
  /** Each write to the chain, in order, with the call that asked for it. */
  writes: Array<{
    step: string;
    request: TraceViewStep;
    verify: TraceViewStep;
    /** Who signed the write on the chain; set only once it is verified. */
    signedBy: Signer | null;
    /** Where the write is kept for an auditor; null from a Core that doesn't say. */
    kept: TraceViewStep | null;
  }>;
  webhooks: TraceViewStep;
  /** Every write the fact needs is verified. Never true with nothing to verify. */
  verified: boolean;
}

const REQUEST_ABSENT: Record<TraceRequestAbsent, string> = {
  get CONSOLE() {
    return t('trace.trace.noApiCallThisWasDone');
  },
  get MCP() {
    return t('trace.trace.noApiCallAiApp');
  },
  get PORTAL() {
    return t('trace.trace.noApiCallTheMemberDid');
  },
  get WORKER() {
    return t('trace.trace.noApiCallOctapsWorkerDid');
  },
  get EXPIRED() {
    return t('trace.trace.noApiCallShownItIs');
  },
  get NOT_LOGGED() {
    return t('trace.trace.noApiCallIsLinkedTo');
  },
};

const DELIVERIES_ABSENT: Record<TraceDeliveriesAbsent, string> = {
  get NO_ENDPOINT() {
    return t('trace.trace.noWebhookEndpointTakesThisEvent');
  },
};

function requestStep(write: TraceWrite): TraceViewStep {
  const expired = write.requestAbsent === 'EXPIRED' ? write.expiredRequest : null;
  if (!write.request && expired)
    return {
      state: 'absent',
      absent: t('trace.trace.keyAskedPastTheLog', {
        name: expired.credential.name,
        prefix: expired.credential.keyPrefix,
      }),
      links: [
        { type: 'apiKey', id: expired.credential.id },
        { type: 'keyTransactions', id: expired.credential.id },
      ],
    };
  if (!write.request)
    return {
      state: 'absent',
      absent: whyNoCall(write),
      // A write an AI app made: the person's tool calls, the change among them.
      links:
        write.requestAbsent === 'MCP' && write.via
          ? [{ type: 'mcpActivity', id: write.via.user.id }]
          : [],
    };
  return {
    state: write.request.statusCode < 400 ? 'done' : 'failed',
    links: [
      { type: 'request', id: write.request.requestId },
      { type: 'apiKey', id: write.request.credential.id },
      { type: 'keyTransactions', id: write.request.credential.id },
    ],
  };
}

/**
 * Why a write has no API call, naming the person and the AI app when Core gives them. A reason this
 * build doesn't know yet (a newer Core) reads as "not linked", never as blank.
 */
function whyNoCall(write: TraceWrite): string {
  const via = write.via;
  if (write.requestAbsent === 'MCP' && via)
    return via.user.label
      ? t('trace.trace.noApiCallDoneByThroughApp', { name: via.user.label, app: via.clientName })
      : t('trace.trace.noApiCallDoneThroughApp', { app: via.clientName });
  if (write.requestAbsent === 'CONSOLE' && write.actor?.label)
    return t('trace.trace.noApiCallConsoleBy', { name: write.actor.label });
  const reason = write.requestAbsent ?? 'NOT_LOGGED';
  return Object.hasOwn(REQUEST_ABSENT, reason) ? REQUEST_ABSENT[reason] : REQUEST_ABSENT.NOT_LOGGED;
}

export type Signer = 'customer' | 'OctaP';

/**
 * Who signs each kind of write, which the chain itself enforces (`credit_account.move`):
 * `use_voucher`, `claim_voucher` and `redeem` assert that the sender is the account's beneficiary,
 * the member's own address, so only the customer can sign a use, a paid claim or a points redeem.
 * `earn`, `grant_voucher`, `reverse_earn` and `reverse_redeem` take OctaP's `IssuerCap`, so OctaP
 * signs an earn, a grant, a reversal and a refund. Expiry, adjustment and transfer have no signed
 * write of their own here, so they name no signer.
 */
const SIGNER: Partial<Record<string, Signer>> = {
  use: 'customer',
  claim: 'customer',
  redeem: 'customer',
  earn: 'OctaP',
  grant: 'OctaP',
  reversal: 'OctaP',
  refund: 'OctaP',
};

function verifyStep(record: TraceLedgerRecord | null): TraceViewStep {
  if (!record)
    return { state: 'absent', absent: t('trace.trace.nothingToVerifyForThisStep'), links: [] };
  const links: TraceLink[] = record.digest ? [{ type: 'suiTransaction', id: record.digest }] : [];
  if (record.status === 'PENDING') return { state: 'pending', links };
  return { state: record.status === 'CONFIRMED' ? 'done' : 'failed', links };
}

/** A sealed day as people read it: "11 Dec 2026". Periods are UTC days. */
const sealedDay = (iso: string) =>
  dateFormat({ day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(iso),
  );

/**
 * Where a write is kept for an auditor (the fifth step): the sealed day that holds it, the day it
 * goes into once that day ends, or why no sealed record holds it. `null` when Core doesn't say.
 */
function keptStep(write: TraceWrite): TraceViewStep | null {
  const period = write.sealedIn;
  if (period)
    return period.status === 'SEALED'
      ? {
          state: 'done',
          links: [{ type: 'sealedDay', id: period.periodId }],
          note: t('trace.trace.keptInTheSealedRecordOf', { day: sealedDay(period.periodStart) }),
        }
      : {
          state: 'pending',
          links: [{ type: 'sealedDay', id: period.periodId }],
          note: t('trace.trace.keptBeingSealed', { day: sealedDay(period.periodStart) }),
        };
  switch (write.sealedAbsent) {
    case 'NOT_SEALED_YET':
      return {
        state: 'pending',
        links: [],
        note: write.record?.confirmedAt
          ? t('trace.trace.keptOnceTheDayEnds', { day: sealedDay(write.record.confirmedAt) })
          : t('trace.trace.keptOnceItsDayEnds'),
      };
    case 'NOT_CONFIRMED':
      return write.record?.status === 'FAILED'
        ? { state: 'absent', absent: t('trace.trace.keptNotItFailed'), links: [] }
        : { state: 'pending', links: [], note: t('trace.trace.keptOnceVerified') };
    case 'NOT_IN_LEDGER':
      return {
        state: 'absent',
        absent:
          write.step === 'expiry'
            ? t('trace.trace.keptNotExpiry')
            : write.step === 'grant' || write.step === 'use'
              ? t('trace.trace.keptNotBeforeVouchers')
              : t('trace.trace.keptNotOffChain'),
        links: [],
      };
    default:
      return null;
  }
}

/** The give row of a copy given from the console, which Core files under the voucher. */
function voucherGives(trace: Trace): TraceLink[] {
  const copy = trace.voucherCopy;
  const give = trace.ledger.find(
    (write) => write.step === 'grant' && write.requestAbsent === 'CONSOLE',
  );
  if (!copy || !give) return [];
  return [
    {
      type: 'voucherGives',
      id: copy.voucherId,
      actorId: give.actor?.id ?? null,
      day: copy.claimedAt.slice(0, 10),
    },
  ];
}

function recordedStep(trace: Trace): TraceViewStep {
  if (trace.transaction) {
    const member = trace.transaction.organizationEndUserId;
    return {
      state: trace.transaction.status === 'FAILED' ? 'failed' : 'done',
      links: [
        { type: 'member', id: member },
        { type: 'memberTransactions', id: member },
        { type: 'auditRows', id: trace.transaction.id, targetType: 'loyalty_transaction' },
      ],
    };
  }
  if (trace.voucherCopy)
    return {
      state: 'done',
      links: [
        { type: 'voucherCopies', id: trace.voucherCopy.voucherId },
        { type: 'member', id: trace.voucherCopy.organizationEndUserId },
        { type: 'auditRows', id: trace.voucherCopy.id, targetType: 'voucher_ownership' },
        ...voucherGives(trace),
      ],
    };
  return { state: 'absent', absent: t('trace.trace.octapHasNoRecordOfThis'), links: [] };
}

/**
 * Writes whose event Core sends when it accepts them, before the chain has them, and whether another
 * follows once verified: an earn's `credits.earned` (then `credits.earn.confirmed`), a reversal's
 * `credits.reversed` (nothing after). Every other write's event waits for the chain
 * (`voucher.granted`, `voucher.redeemed`, `credits.redemption.confirmed`…).
 */
const SENT_ON_ACCEPT: Partial<Record<string, { followUp: boolean }>> = {
  earn: { followUp: true },
  reversal: { followUp: false },
};

function webhooksStep(trace: Trace): TraceViewStep {
  const pending = trace.ledger.filter((write) => write.record?.status === 'PENDING');
  const earlyEvent = pending.some((write) => SENT_ON_ACCEPT[write.step]);
  const followUp = pending.some((write) => SENT_ON_ACCEPT[write.step]?.followUp);
  // While a write whose event waits for the chain is verifying, no webhook yet is expected: saying
  // none was sent, or that no endpoint takes it, would read as a fault.
  if (trace.deliveries.length === 0 && pending.length > 0 && !earlyEvent)
    return { state: 'pending', absent: t('trace.trace.webhooksAreSentOnceItIs'), links: [] };
  if (trace.deliveries.length === 0)
    return {
      state: 'absent',
      absent: trace.deliveriesAbsent
        ? DELIVERIES_ABSENT[trace.deliveriesAbsent]
        : t('trace.trace.noWebhookWasSentForThis'),
      links: [],
    };
  const statuses = trace.deliveries.map((delivery) => delivery.status);
  return {
    state: statuses.includes('DEAD_LETTER')
      ? 'failed'
      : statuses.every((status) => status === 'DELIVERED')
        ? 'done'
        : 'pending',
    // An earn still verifying has sent its first event; the confirmed one is still to come.
    note: followUp ? t('trace.trace.anotherGoesOutOnceVerified') : undefined,
    links: trace.deliveries.map((delivery) => ({ type: 'delivery', id: delivery.id })),
  };
}

export function traceView(trace: Trace): TraceView {
  const writes = trace.ledger.map((write) => {
    const verify = verifyStep(write.record);
    return {
      step: write.step,
      request: requestStep(write),
      verify,
      // Only once the chain has it: a use still waiting may not be signed yet.
      signedBy: verify.state === 'done' ? (SIGNER[write.step] ?? null) : null,
      kept: keptStep(write),
    };
  });
  return {
    recorded: recordedStep(trace),
    writes,
    webhooks: webhooksStep(trace),
    verified: writes.length > 0 && writes.every((write) => write.verify.state === 'done'),
  };
}

/** A write in a shop owner's words: what happened, not Core's step name. */
const WRITE_TITLE: Record<string, string> = {
  get earn() {
    return t('trace.trace.pointsEarned');
  },
  get redeem() {
    return t('trace.trace.pointsRedeemed');
  },
  get reversal() {
    return t('trace.trace.pointsReversed');
  },
  get transfer() {
    return t('trace.trace.pointsTransferred');
  },
  get expiry() {
    return t('trace.trace.pointsExpired');
  },
  get adjustment() {
    return t('trace.trace.pointsAdjusted');
  },
  get claim() {
    return t('trace.trace.voucherClaimed');
  },
  get grant() {
    return t('trace.trace.voucherGiven');
  },
  get use() {
    return t('trace.trace.voucherUsed');
  },
  get refund() {
    return t('trace.trace.pointsRefunded');
  },
};

export function writeTitle(step: string): string {
  const known = WRITE_TITLE[step];
  if (known) return known;
  const words = step.replaceAll('_', ' ');
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

/**
 * What the recorded fact's status says. A transaction's status is its verification: Core marks it
 * CONFIRMED when the chain has the write, FAILED when the chain refused it, PENDING until then. So
 * it reads as the evidence badge (Verified / Verifying… / Not verified), never as "Confirmed".
 * REVERSED is a later business fact, said as a word. A voucher copy's status (Ready, Used, …) is
 * its own, worded by the console's copy labels.
 */
export type RecordState =
  { evidence: 'confirmed' | 'pending' | 'failed' } | { word: string } | { copy: string } | null;

export function recordState(trace: Trace): RecordState {
  const status = trace.transaction?.status;
  if (status === 'CONFIRMED') return { evidence: 'confirmed' };
  if (status === 'PENDING') return { evidence: 'pending' };
  if (status === 'FAILED') return { evidence: 'failed' };
  if (status === 'REVERSED') return { word: t('trace.trace.reversed') };
  if (trace.voucherCopy) return { copy: trace.voucherCopy.status };
  return null;
}

/** How often an open trace reads again while a write is still verifying, like the evidence view. */
export const TRACE_REFRESH_MS = 5_000;

/** Whether the trace should read again by itself: a write is still verifying. */
export function stillVerifying(result: TraceResult | undefined): boolean {
  return (
    result?.status === 'FOUND' &&
    result.trace.ledger.some((write) => write.record?.status === 'PENDING')
  );
}

/* ------------------------------------------------------------------ Receipt */

/** Which way a transaction moves the member's points, for the receipt's amount. */
const POINTS_SIGN: Partial<Record<string, '+' | '−'>> = {
  EARN: '+',
  REDEEM: '−',
  EXPIRY: '−',
};

/** The head of the receipt: what happened, how much, for whom, under which order, and when. */
export interface ReceiptHead {
  /** "Points earned · order TC-10482". */
  title: string;
  /** The big figure: "+120" with "points", or the voucher's title with its serial. */
  amount: { figure: string; unit: string } | { voucher: string; serial: string };
  memberId: string;
  at: string;
  /** A failed transaction moved nothing: its figure is struck through. */
  failed: boolean;
}

export function receiptHead(trace: Trace): ReceiptHead | null {
  const { transaction, voucherCopy } = trace;
  if (transaction) {
    const what = writeTitle(transaction.transactionType.toLowerCase());
    const sign = POINTS_SIGN[transaction.transactionType] ?? '';
    return {
      title: transaction.receiptReference
        ? `${what} · ${t('trace.tracePanel.orderRef', { ref: transaction.receiptReference })}`
        : what,
      amount: {
        figure: `${sign}${numberFormat().format(transaction.pointsAmount)}`,
        unit: t('trace.trace.pointsUnit', { count: transaction.pointsAmount }),
      },
      memberId: transaction.organizationEndUserId,
      at: transaction.createdAt,
      failed: transaction.status === 'FAILED',
    };
  }
  if (voucherCopy)
    return {
      title: writeTitle(trace.ledger[0]?.step ?? 'claim'),
      amount: { voucher: voucherCopy.voucherTitle, serial: voucherCopy.serialCode },
      memberId: voucherCopy.organizationEndUserId,
      at: voucherCopy.claimedAt,
      failed: false,
    };
  return null;
}

/**
 * The receipt's seal: Verified once every write is on the chain, else where the first open one
 * stands. Null when nothing needs verifying (an expiry, a grant not queued yet).
 */
export function receiptSeal(trace: Trace): 'confirmed' | 'pending' | 'failed' | null {
  const records = trace.ledger.map((write) => write.record).filter((record) => record !== null);
  if (records.length === 0) return null;
  if (records.some((record) => record.status === 'FAILED')) return 'failed';
  if (records.some((record) => record.status === 'PENDING')) return 'pending';
  return 'confirmed';
}

/**
 * The time beside each step, right-aligned: the first moment as a clock time, every later one as an
 * offset from it ("+2.4 s"), so a reader sees at once how long each step took.
 */
export function stepClock(at: string | null | undefined, start: number | null): string | null {
  if (!at || start === null) return null;
  const time = ms(at);
  if (time <= start)
    return dateFormat({ hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(time);
  return `+${fmtDuration(time - start)}`;
}

/** When the fact began: its first call, record, confirmation or delivery. */
export function traceStart(trace: Trace): number | null {
  const times = [
    trace.transaction?.createdAt,
    trace.voucherCopy?.claimedAt,
    ...trace.ledger.map((write) => write.request?.createdAt),
    ...trace.ledger.map((write) => write.record?.confirmedAt),
    ...trace.deliveries.map((delivery) => delivery.createdAt),
  ]
    .filter((at): at is string => !!at)
    .map(ms);
  return times.length ? Math.min(...times) : null;
}

/* ------------------------------------------------------------------ Waterfall */

/**
 * The trace on a time axis, for the Waterfall tab: one row per stage, the call with its latency, the
 * verification from the call until the chain confirmed it, each webhook at the time it was queued.
 * Core gives no spans inside a call, so a row is a stage, not a function.
 */
export type SpanKind = 'recorded' | 'request' | 'verify' | 'delivery';

export interface TraceSpan {
  id: string;
  kind: SpanKind;
  label: string;
  /** The write a request or verification belongs to, in words; null for the others. */
  group: string | null;
  state: StepState;
  start: number;
  end: number;
  /** Still running: a verification not confirmed yet, drawn up to now. */
  open: boolean;
  /** The ledger entry a request or verification comes from. */
  writeIndex?: number;
  deliveryId?: string;
}

const DELIVERY_STATE: Record<'DELIVERED' | 'PENDING' | 'DEAD_LETTER', StepState> = {
  DELIVERED: 'done',
  PENDING: 'pending',
  DEAD_LETTER: 'failed',
};

const ms = (iso: string) => new Date(iso).getTime();

export function traceSpans(trace: Trace, now = Date.now()): TraceSpan[] {
  const view = traceView(trace);
  const spans: TraceSpan[] = [];
  const recordedAt = trace.transaction?.createdAt ?? trace.voucherCopy?.claimedAt ?? null;
  if (recordedAt)
    spans.push({
      id: 'recorded',
      kind: 'recorded',
      label: t('trace.trace.recordedByOctap'),
      group: null,
      state: view.recorded.state,
      start: ms(recordedAt),
      end: ms(recordedAt),
      open: false,
    });
  trace.ledger.forEach((write, index) => {
    const group = writeTitle(write.step);
    const steps = view.writes[index];
    let callEnd: number | null = null;
    if (write.request) {
      const start = ms(write.request.createdAt);
      callEnd = start + write.request.latencyMs;
      spans.push({
        id: `request-${index}`,
        kind: 'request',
        label: t('trace.trace.theShopsRequest'),
        group,
        state: steps.request.state,
        start,
        end: callEnd,
        open: false,
        writeIndex: index,
      });
    }
    if (write.record) {
      const confirmed = write.record.confirmedAt ? ms(write.record.confirmedAt) : null;
      const start = callEnd ?? (recordedAt ? ms(recordedAt) : confirmed);
      if (start === null) return;
      const open = write.record.status === 'PENDING';
      spans.push({
        id: `verify-${index}`,
        kind: 'verify',
        label: t('trace.trace.verification'),
        group,
        state: steps.verify.state,
        start,
        end: Math.max(start, confirmed ?? (open ? now : start)),
        open,
        writeIndex: index,
      });
    }
  });
  for (const delivery of trace.deliveries)
    spans.push({
      id: `delivery-${delivery.id}`,
      kind: 'delivery',
      label: t('trace.trace.webhookEventtype', {
        eventType: delivery.eventType,
      }),
      group: null,
      state: DELIVERY_STATE[delivery.status],
      start: ms(delivery.createdAt),
      end: ms(delivery.createdAt),
      open: false,
      deliveryId: delivery.id,
    });
  return spans;
}

/** A wait longer than this is drawn as a break, so a 100 ms call stays visible beside a 4 min wait. */
export const BREAK_MS = 2_000;
/** How wide a break draws, as a share of the waits that are drawn to scale. */
const BREAK_SHARE = 0.15;

export interface WaterfallAxis {
  /** Where a time falls, from 0 to 100. */
  at: (time: number) => number;
  breaks: Array<{ from: number; to: number; waitedMs: number }>;
}

/**
 * A time axis that keeps short stages readable: each gap between two moments draws to scale, except
 * a gap over `BREAK_MS`, which draws at a fixed width and is labelled with how long it was.
 */
export function waterfallAxis(spans: TraceSpan[]): WaterfallAxis {
  const times = [...new Set(spans.flatMap((span) => [span.start, span.end]))].sort((a, b) => a - b);
  if (times.length < 2) return { at: () => 0, breaks: [] };
  const gaps = times.slice(1).map((time, index) => time - times[index]);
  const scaled = gaps.filter((gap) => gap <= BREAK_MS).reduce((sum, gap) => sum + gap, 0);
  // With nothing to scale (only long waits), every break draws the same width.
  const breakWidth = scaled > 0 ? scaled * BREAK_SHARE : 1;
  const widths = gaps.map((gap) => (gap > BREAK_MS ? breakWidth : gap));
  const positions = [0];
  for (const width of widths) positions.push(positions[positions.length - 1] + width);
  const total = positions[positions.length - 1];
  const pct = (position: number) => (position / total) * 100;
  const at = (time: number) => {
    if (time <= times[0]) return 0;
    const index = times.findIndex((point) => point >= time);
    if (index === -1) return 100;
    if (times[index] === time) return pct(positions[index]);
    const share = (time - times[index - 1]) / (times[index] - times[index - 1]);
    return pct(positions[index - 1] + share * widths[index - 1]);
  };
  const breaks = gaps.flatMap((gap, index) =>
    gap > BREAK_MS
      ? [{ from: pct(positions[index]), to: pct(positions[index + 1]), waitedMs: gap }]
      : [],
  );
  return { at, breaks };
}

/** A duration in the largest unit that reads naturally: 182 ms, 4.2 s, 4 min, 2 h 5 min, 3 d. */
export function fmtDuration(durationMs: number): string {
  if (durationMs < 1_000) return `${Math.round(durationMs)} ms`;
  if (durationMs < 60_000)
    return t('trace.trace.nSeconds', {
      n: numberFormat({ minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(
        durationMs / 1_000,
      ),
    });
  const minutes = Math.round(durationMs / 60_000);
  if (minutes < 60) return t('trace.trace.nMinutes', { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24)
    return minutes % 60
      ? t('trace.trace.nHoursMinutes', { h: hours, m: minutes % 60 })
      : t('trace.trace.nHours', { n: hours });
  return t('trace.trace.nDays', { n: Math.round(hours / 24) });
}

/* ---------------------------------------------------------------------------- the trail back */

/**
 * How the Owner got to the trace that is open, kept in the browser history's state: the traces
 * before it (each a page with its `?trace=`), and the page the first one opened over. Following a
 * key to its transactions and tracing one of them adds a step; Back goes one step back; closing
 * returns to the first page with its own filters.
 */
export interface TraceTrail {
  back: string[];
  origin: string | null;
}

const NO_TRAIL: TraceTrail = { back: [], origin: null };

/** The trail a history state carries, or none. */
export function readTrail(state: unknown): TraceTrail {
  const trail = (state as { traceTrail?: Partial<TraceTrail> } | null)?.traceTrail;
  if (!trail || !Array.isArray(trail.back)) return NO_TRAIL;
  return {
    back: trail.back.filter((href): href is string => typeof href === 'string'),
    origin: typeof trail.origin === 'string' ? trail.origin : null,
  };
}

/** The history state for leaving the trace open at `current` (path and search) for another. */
export function trailOnward(trail: TraceTrail, current: string): { traceTrail: TraceTrail } {
  const [pathname, search = ''] = current.split('?');
  return {
    traceTrail: {
      back: [...trail.back, current],
      origin: trail.origin ?? `${pathname}${traceSearch(search ? `?${search}` : '', null)}`,
    },
  };
}

/** Where Back goes, and the state to carry there; `null` on the first trace. */
export function trailBack(
  trail: TraceTrail,
): { to: string; state: { traceTrail: TraceTrail } } | null {
  const to = trail.back.at(-1);
  return to
    ? { to, state: { traceTrail: { back: trail.back.slice(0, -1), origin: trail.origin } } }
    : null;
}

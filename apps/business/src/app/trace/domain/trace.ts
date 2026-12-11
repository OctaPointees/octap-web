import { t } from '@octap/shared/i18n';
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

export type TraceRequestAbsent = 'CONSOLE' | 'PORTAL' | 'WORKER' | 'EXPIRED' | 'NOT_LOGGED';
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
}

/** One write to the chain (an earn, a claim, a use…) and the API call that asked for it. */
export interface TraceWrite {
  step: string;
  /** Null when there is nothing to verify for it (an expiry, a grant not queued yet). */
  record: TraceLedgerRecord | null;
  request: TraceRequest | null;
  requestAbsent: TraceRequestAbsent | null;
}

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
  | { type: 'delivery'; id: string };

export interface TraceViewStep {
  state: StepState;
  /** Why the step has nothing (yet), in words, shown in place of its content. */
  absent?: string;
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
  }>;
  webhooks: TraceViewStep;
  /** Every write the fact needs is verified. Never true with nothing to verify. */
  verified: boolean;
}

const REQUEST_ABSENT: Record<TraceRequestAbsent, string> = {
  get CONSOLE() {
    return t('trace.trace.noApiCallThisWasDone');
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
  if (!write.request)
    return {
      state: 'absent',
      absent: REQUEST_ABSENT[write.requestAbsent ?? 'NOT_LOGGED'],
      links: [],
    };
  return {
    state: write.request.statusCode < 400 ? 'done' : 'failed',
    links: [
      { type: 'request', id: write.request.requestId },
      { type: 'apiKey', id: write.request.credential.id },
    ],
  };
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

function recordedStep(trace: Trace): TraceViewStep {
  if (trace.transaction) {
    const member = trace.transaction.organizationEndUserId;
    return {
      state: trace.transaction.status === 'FAILED' ? 'failed' : 'done',
      links: [
        { type: 'member', id: member },
        { type: 'memberTransactions', id: member },
      ],
    };
  }
  if (trace.voucherCopy)
    return {
      state: 'done',
      links: [
        { type: 'voucherCopies', id: trace.voucherCopy.voucherId },
        { type: 'member', id: trace.voucherCopy.organizationEndUserId },
      ],
    };
  return { state: 'absent', absent: t('trace.trace.octapHasNoRecordOfThis'), links: [] };
}

function webhooksStep(trace: Trace): TraceViewStep {
  // Core sends most events once the chain has the write, so while one is verifying, no webhook yet
  // is expected: saying none was sent, or that no endpoint takes it, would read as a fault.
  if (
    trace.deliveries.length === 0 &&
    trace.ledger.some((write) => write.record?.status === 'PENDING')
  )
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

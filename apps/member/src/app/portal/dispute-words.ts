import type {
  MemberPortalActivity,
  MemberPortalDispute,
  MemberPortalVoucher,
} from '@octap/internal-sdk';
import { formatDay } from '@/app/receipts/receipt-words';
import type { PortalError } from '@/services/portal.service';
import { fmt, t } from '@octap/shared/i18n';

/**
 * A customer's reports ("Report a problem") in plain words. Core sends no email about them: the
 * shop's page is where the customer checks how each one stands.
 */

/** Core's limits on a report (`MEMBER_DISPUTE_NOTE_MAX_LENGTH`, the order number's length). */
export const NOTE_MAX = 500;
export const ORDER_REFERENCE_MAX = 100;
/** At most this many open at one shop (`MEMBER_DISPUTE_OPEN_LIMIT`). */
export const OPEN_LIMIT = 5;

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Today in Vietnam, `YYYY-MM-DD`: Core refuses a purchase date after it. */
export const todayInVietnam = (now = Date.now()) =>
  new Date(now + VN_OFFSET_MS).toISOString().slice(0, 10);

/** "A purchase didn't earn points", "Order returned", "Voucher didn't work", "Not made by me". */
export const disputeTitle = (dispute: Pick<MemberPortalDispute, 'kind'>) =>
  t(`portal.disputes.kind.${dispute.kind}`);

/** "Order A-1031 · 400.000 ₫ · bought 15 Dec 2026", for a purchase that earned nothing. */
export function disputeDetail(dispute: MemberPortalDispute): string | null {
  if (dispute.kind !== 'NOT_CREDITED') return null;
  return (
    [
      dispute.orderReference && t('portal.words.order', { reference: dispute.orderReference }),
      dispute.purchaseAmount !== null && fmt.vnd(dispute.purchaseAmount),
      dispute.purchasedOn &&
        t('portal.disputes.boughtOn', { day: formatDay(`${dispute.purchasedOn}T00:00:00+07:00`) }),
    ]
      .filter(Boolean)
      .join(' · ') || null
  );
}

/**
 * What a report on a line or a voucher is about, so two "Order returned" reports read apart: the
 * line's points and day from the shop's activity, or the voucher's title and serial. Null when
 * neither is loaded (or for a purchase that earned nothing, which `disputeDetail` describes).
 */
export function disputeSubject(
  dispute: Pick<MemberPortalDispute, 'transactionId' | 'voucherOwnershipId'>,
  lines: readonly Pick<MemberPortalActivity, 'transactionId' | 'points' | 'at'>[] = [],
  vouchers: readonly Pick<
    MemberPortalVoucher,
    'voucherOwnershipId' | 'title' | 'serialCode'
  >[] = [],
): string | null {
  if (dispute.transactionId) {
    const line = lines.find((item) => item.transactionId === dispute.transactionId);
    if (!line) return null;
    return t('portal.disputes.aboutLine', {
      points: fmt.number(Math.abs(line.points ?? 0)),
      day: formatDay(line.at),
    });
  }
  if (dispute.voucherOwnershipId) {
    const voucher = vouchers.find((item) => item.voucherOwnershipId === dispute.voucherOwnershipId);
    return voucher ? `${voucher.title} · ${voucher.serialCode}` : null;
  }
  return null;
}

/** Whether the member reached `OPEN_LIMIT` open reports at this shop, so no new one is offered. */
export const atOpenLimit = (disputes: readonly Pick<MemberPortalDispute, 'status'>[] | undefined) =>
  (disputes ?? []).filter((dispute) => dispute.status === 'OPEN').length >= OPEN_LIMIT;

const KNOWN_STEPS = ['earn', 'redeem', 'reversal', 'claim', 'grant', 'use', 'refund'];
const KNOWN_MOMENTS = [
  'ACCEPTED',
  'HELD',
  'ASKED',
  'SIGNED',
  'SENT',
  'CONFIRMED',
  'RELEASED',
  'CANCELLED',
  'FAILED',
];
const KNOWN_CHANNELS = ['STORE_SYSTEM', 'AI_APP', 'SHOP_TEAM', 'YOU', 'OCTAP'];

/** "Points spent", "Voucher used": one step of what the report is about. */
export const evidenceStepLabel = (step: string) =>
  KNOWN_STEPS.includes(step)
    ? t(`portal.disputes.evidence.step.${step}`)
    : t('portal.disputes.evidence.step.other');

/** "You confirmed", "Cancelled by the shop": one moment of a step, as the shop's Owner sees it too. */
export function evidenceMomentLabel(moment: {
  kind: string;
  by?: 'BUSINESS' | 'CUSTOMER';
}): string {
  if (moment.kind === 'CANCELLED' && moment.by)
    return t(`portal.disputes.evidence.moment.CANCELLED_${moment.by}`);
  return KNOWN_MOMENTS.includes(moment.kind)
    ? t(`portal.disputes.evidence.moment.${moment.kind}`)
    : moment.kind.toLowerCase();
}

/** Where a step came from, at the level a customer may know; null when nothing recorded it. */
export const evidenceChannelLabel = (channel: string | null) =>
  channel && KNOWN_CHANNELS.includes(channel)
    ? t(`portal.disputes.evidence.channel.${channel}`)
    : null;

export type DisputeTone = 'waiting' | 'fixed' | 'refused';

/** How a report stands: a short label, its tone, and a line saying how or why when Core tells. */
export interface DisputeStanding {
  label: string;
  tone: DisputeTone;
  detail: string | null;
}

export function disputeStanding(
  dispute: Pick<MemberPortalDispute, 'status' | 'resolution' | 'rejectReason'>,
): DisputeStanding {
  if (dispute.status === 'OPEN')
    return { label: t('portal.disputes.status.OPEN'), tone: 'waiting', detail: null };
  if (dispute.status === 'RESOLVED')
    return {
      label: t('portal.disputes.status.RESOLVED'),
      tone: 'fixed',
      detail: dispute.resolution ? t(`portal.disputes.resolution.${dispute.resolution}`) : null,
    };
  // Only the reasons the customer can act on come through; any other reads as one sentence.
  const shown =
    dispute.rejectReason === 'ORDER_NOT_FOUND' ||
    dispute.rejectReason === 'ALREADY_CREDITED' ||
    dispute.rejectReason === 'AGAINST_TERMS';
  return {
    label: t('portal.disputes.status.REJECTED'),
    tone: 'refused',
    detail: shown
      ? t(`portal.disputes.rejectReason.${dispute.rejectReason}`)
      : t('portal.disputes.couldNotAccept'),
  };
}

/** The "Order returned" reason on a line the shop reversed, when Core says why. */
export function reversalReasonLabel(line: Pick<MemberPortalActivity, 'reversalReason'>) {
  const reason = line.reversalReason;
  if (reason === 'CUSTOMER_RETURN' || reason === 'ORDER_CANCELLED' || reason === 'WRONG_ORDER')
    return t(`portal.disputes.reversalReason.${reason}`);
  return null;
}

/** "A purchase didn't earn points", as typed in the form. */
export interface NotCreditedForm {
  orderReference: string;
  purchasedOn: string;
  purchaseAmount: string;
  note: string;
}

export type NotCreditedField = keyof NotCreditedForm;

/**
 * The amount as typed, in whole ₫: plain digits, or digits in groups of three with one separator
 * throughout, "." or "," or a space ("150.000", "150,000", "150 000"), with an optional "₫" after.
 * Anything else, such as "150.5" or "1.50.000", is refused rather than guessed at.
 */
export const parseAmount = (typed: string): number | null => {
  const text = typed
    .trim()
    .replace(/\s*₫$/, '')
    .replace(/\u00a0/g, ' ');
  if (!/^(\d+|\d{1,3}([., ])\d{3}(\2\d{3})*)$/.test(text)) return null;
  const value = Number(text.replace(/[., ]/g, ''));
  return Number.isSafeInteger(value) ? value : null;
};

/**
 * Checks the form the way Core will, so the customer reads what to fix next to the field. Returns
 * the body to send, or the problem with each field.
 */
export function readNotCredited(
  form: NotCreditedForm,
  now = Date.now(),
):
  | { ok: true; body: NotCreditedBody }
  | { ok: false; problems: Partial<Record<NotCreditedField, string>> } {
  const problems: Partial<Record<NotCreditedField, string>> = {};
  const orderReference = form.orderReference.trim();
  if (!orderReference) problems.orderReference = t('portal.disputes.form.orderRequired');
  else if (orderReference.length > ORDER_REFERENCE_MAX)
    problems.orderReference = t('portal.disputes.form.orderTooLong', { max: ORDER_REFERENCE_MAX });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.purchasedOn))
    problems.purchasedOn = t('portal.disputes.form.dateRequired');
  else if (form.purchasedOn > todayInVietnam(now))
    problems.purchasedOn = t('portal.disputes.form.dateInFuture');
  const amount = parseAmount(form.purchaseAmount);
  if (amount === null || amount <= 0)
    problems.purchaseAmount = t('portal.disputes.form.amountInvalid');
  const note = form.note.trim();
  if (note.length > NOTE_MAX)
    problems.note = t('portal.disputes.form.noteTooLong', { max: NOTE_MAX });
  if (Object.keys(problems).length) return { ok: false, problems };
  return {
    ok: true,
    body: {
      kind: 'NOT_CREDITED',
      orderReference,
      purchasedOn: form.purchasedOn,
      purchaseAmount: amount!,
      ...(note ? { note } : {}),
    },
  };
}

export interface NotCreditedBody {
  kind: 'NOT_CREDITED';
  orderReference: string;
  purchasedOn: string;
  purchaseAmount: number;
  note?: string;
}

/** Core's 409 codes when filing, each with its sentence. */
const REFUSAL: Record<string, string> = {
  DISPUTE_ALREADY_OPEN: 'alreadyOpen',
  DISPUTE_ALREADY_RETURNED: 'alreadyReturned',
  DISPUTE_ALREADY_CREDITED: 'alreadyCredited',
  DISPUTE_LIMIT: 'limit',
  DISPUTE_NOT_DISPUTABLE: 'notDisputable',
};

/** Why a report wasn't sent, plainly, read from Core's status and its 409 `code`. */
export function filingProblem(error: unknown): string {
  // Read by shape, not `instanceof`: the service module reads Vite's env, which tests don't have.
  if (!(error instanceof Error) || !('problem' in error))
    return t('portal.disputes.problem.unavailable');
  const { problem, code = '' } = error as Partial<PortalError> & Error;
  if (problem === 'not-found') return t('portal.disputes.problem.notFound');
  if (problem === 'invalid') return t('portal.disputes.problem.invalid');
  if (problem === 'refused')
    return t(`portal.disputes.problem.${REFUSAL[code] ?? 'notDisputable'}`, { count: OPEN_LIMIT });
  return t('portal.disputes.problem.unavailable');
}

/** What a member can report about one spend or claim line, or one used voucher. */
export type ReportSubject =
  | { transactionId: string; voucherOwnershipId?: never }
  | { voucherOwnershipId: string; transactionId?: never };

/** The kinds offered on a line (`RETURNED`, `NOT_ME`) or on a used voucher (`VOUCHER_BROKEN`, `NOT_ME`). */
export const kindsFor = (subject: ReportSubject): LineReportKind[] =>
  subject.transactionId ? ['RETURNED', 'NOT_ME'] : ['VOUCHER_BROKEN', 'NOT_ME'];

export type LineReportKind = 'RETURNED' | 'VOUCHER_BROKEN' | 'NOT_ME';

/** "Order returned", "I didn't make this", "Voucher didn't work", "I didn't use this". */
export const kindChoice = (kind: LineReportKind, subject: ReportSubject) =>
  t(
    `portal.disputes.choice.${kind === 'NOT_ME' ? (subject.transactionId ? 'NOT_ME_LINE' : 'NOT_ME_VOUCHER') : kind}`,
  );

/** The body for a report on a line or a voucher; an empty note is left out. */
export function lineReportBody(
  kind: LineReportKind,
  subject: ReportSubject,
  note: string,
):
  | {
      ok: true;
      body: {
        kind: LineReportKind;
        transactionId?: string;
        voucherOwnershipId?: string;
        note?: string;
      };
    }
  | { ok: false; problem: string } {
  const trimmed = note.trim();
  if (trimmed.length > NOTE_MAX)
    return { ok: false, problem: t('portal.disputes.form.noteTooLong', { max: NOTE_MAX }) };
  return {
    ok: true,
    body: {
      kind,
      ...(subject.transactionId
        ? { transactionId: subject.transactionId }
        : { voucherOwnershipId: subject.voucherOwnershipId }),
      ...(trimmed ? { note: trimmed } : {}),
    },
  };
}

/** The ids of lines and voucher copies with an open report, so their rows show "Report open". */
export function openSubjects(disputes: readonly MemberPortalDispute[] | undefined) {
  const ids = new Set<string>();
  for (const dispute of disputes ?? []) {
    if (dispute.status !== 'OPEN') continue;
    if (dispute.transactionId) ids.add(dispute.transactionId);
    if (dispute.voucherOwnershipId) ids.add(dispute.voucherOwnershipId);
  }
  return ids;
}

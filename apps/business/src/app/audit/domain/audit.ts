import type {
  AuditActorType,
  ConsoleAuditLogListParams,
  EvidenceArchiveStatus,
  EvidencePeriodSummary,
} from '@octap/internal-sdk';
import type { MismatchedPart } from '@octap/verify';
import { ACTION_FILTERS } from '@octap/shared/audit-log';
import { dateFormat, t } from '@octap/shared/i18n';

/** The page's two tabs, as `?tab=`. */
export type AuditTab = 'history' | 'sealed';

/** `?` parameters of the sealed records: one period open by id, or the one holding an instant. */
export const SEALED_DAY_PARAM = 'day';
export const SEALED_AT_PARAM = 'at';

/** `?drive=`: how connecting Google Drive went, as Core sends the Owner back. */
export const DRIVE_OUTCOME_PARAM = 'drive';

export type DriveOutcome = 'connected' | 'cancelled' | 'no-permission' | 'not-owner' | 'failed';

const DRIVE_OUTCOMES: readonly string[] = [
  'connected',
  'cancelled',
  'no-permission',
  'not-owner',
  'failed',
] satisfies DriveOutcome[];

export const driveOutcomeOf = (value: string | null): DriveOutcome | null =>
  value && DRIVE_OUTCOMES.includes(value) ? (value as DriveOutcome) : null;

/** Filters of the action history, as `?` parameters, so "View history" links can set them. */
export interface HistoryFilters {
  from: string;
  to: string;
  actorType: AuditActorType | '';
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
}

export const HISTORY_PARAMS = [
  'from',
  'to',
  'actorType',
  'actorId',
  'action',
  'targetType',
  'targetId',
] as const satisfies readonly (keyof HistoryFilters)[];

export const NO_HISTORY_FILTERS: HistoryFilters = {
  from: '',
  to: '',
  actorType: '',
  actorId: '',
  action: '',
  targetType: '',
  targetId: '',
};

const DAY_MS = 86_400_000;

/**
 * The part of the history a Business Developer reads, as Core filters it: the integration's own
 * entries (API keys, webhooks, a sandbox reset). The Owner reads all of it.
 */
const DEVELOPER_TARGETS: ReadonlySet<string> = new Set([
  'api_key',
  'webhook_endpoint',
  'webhook_delivery',
  'sandbox',
]);

export const readsHistoryOf = (owner: boolean, targetType: string) =>
  owner || DEVELOPER_TARGETS.has(targetType);

const DEVELOPER_ACTIONS: ReadonlySet<string> = new Set([
  '',
  'api_key.',
  'webhook_endpoint.',
  'webhook_delivery.',
]);

/** The action filters worth offering: a Business Developer's would only ever find nothing. */
export const actionFiltersFor = (owner: boolean) =>
  owner ? ACTION_FILTERS : ACTION_FILTERS.filter((option) => DEVELOPER_ACTIONS.has(option.value));

/**
 * The filters as Core takes them. Dates are whole days in UTC, as the seals count them: `to` is
 * the end of the last day picked. A Business Developer's link to an item Core keeps from them
 * (a member, a voucher) asks for no item, rather than be refused.
 */
export function historyParams(
  filters: HistoryFilters,
  owner = true,
): Omit<ConsoleAuditLogListParams, 'limit' | 'cursor'> {
  const day = (value: string, plus = 0) =>
    new Date(Date.parse(`${value}T00:00:00Z`) + plus).toISOString();
  const item = !filters.targetType || readsHistoryOf(owner, filters.targetType);
  return {
    ...(filters.from ? { from: day(filters.from) } : {}),
    ...(filters.to ? { to: day(filters.to, DAY_MS) } : {}),
    ...(filters.actorType ? { actorType: filters.actorType } : {}),
    ...(filters.actorId ? { actorId: filters.actorId } : {}),
    ...(filters.action ? { action: filters.action } : {}),
    ...(item && filters.targetType ? { targetType: filters.targetType } : {}),
    ...(item && filters.targetId ? { targetId: filters.targetId } : {}),
  };
}

/** A sealed period's actions in the history: the UTC days it covers (one, for a whole day). */
export const dayHistoryFilters = (period: {
  periodStart: string;
  periodEnd: string;
}): HistoryFilters => ({
  ...NO_HISTORY_FILTERS,
  from: utcDay(period.periodStart),
  to: utcDay(new Date(Date.parse(period.periodEnd) - 1).toISOString()),
});

/** `YYYY-MM-DD` of an instant, in UTC: the day whose seal holds it. */
export const utcDay = (iso: string) => new Date(iso).toISOString().slice(0, 10);

const dayFormat = () => dateFormat({ dateStyle: 'medium', timeZone: 'UTC' });
const timeFormat = () => dateFormat({ timeStyle: 'short', timeZone: 'UTC' });

/**
 * A sealed period in words. Core seals whole UTC days, so a day reads "5 Dec 2026"; a shorter period
 * (a demo deployment seals every few minutes) also says its times, so two of them never look alike.
 */
export function periodLabel(period: { periodStart: string; periodEnd: string }): string {
  const start = new Date(period.periodStart);
  const end = new Date(period.periodEnd);
  const day = dayFormat().format(start);
  if (end.getTime() - start.getTime() >= DAY_MS) return day;
  return `${day}, ${timeFormat().format(start)}–${timeFormat().format(end)} UTC`;
}

/** Whether `at` falls in the period: its start included, its end not, as Core builds it. */
export const holds = (period: { periodStart: string; periodEnd: string }, at: string) =>
  Date.parse(period.periodStart) <= Date.parse(at) && Date.parse(at) < Date.parse(period.periodEnd);

/** The outcome of checking a day against its seal on the public ledger. */
export type DayCheck =
  | { verdict: 'match'; checkedAt: string }
  | { verdict: 'changed'; reasons: string[]; checkedAt: string }
  | { verdict: 'unreadable'; checkedAt: string };

/** What differs, said without ledger jargon. */
export const CHANGED_PART: Record<MismatchedPart, string> = {
  get ledger() {
    return t('audit.audit.theDaysPointsTransactionsChangedAfter');
  },
  get audit() {
    return t('audit.audit.theDaysActionHistoryChangedAfter');
  },
  get vouchers() {
    return t('audit.audit.theDaysVoucherRecordsChangedAfter');
  },
  get archives() {
    return t('audit.audit.theDaysBackupCopiesChangedAfter');
  },
  get manifest() {
    return t('audit.audit.octapsRecordOfThisDayDoesnt');
  },
  get seal() {
    return t('audit.audit.noGenuineSealOfThisDay');
  },
};

/** The command an auditor runs on the downloaded file. */
export const VERIFY_COMMAND = 'npx @octap/verify';

/** The command an auditor runs on the full history file. */
export const VERIFY_HISTORY_COMMAND = 'npx @octap/verify history';

/**
 * The day's backup copy, in words: whether it is kept, and whether a later day's seal already
 * locks in which copy it is. `anchoredDay` is the label of that later day, when there is one.
 */
export function backupCopyLabel(
  archive: { status: EvidenceArchiveStatus; anchoredIn: unknown },
  anchoredDay: string | null,
): string {
  switch (archive.status) {
    case 'ARCHIVED':
      return anchoredDay
        ? t('audit.dayPanel.backupKeptLockedBy', { day: anchoredDay })
        : t('audit.dayPanel.backupKeptLockedNext');
    case 'PENDING':
      return t('audit.dayPanel.backupBeingKept');
    case 'SKIPPED':
      return t('audit.dayPanel.backupNone');
    case 'DISABLED':
      return t('audit.dayPanel.backupOff');
    case 'MISMATCH':
      return t('audit.dayPanel.backupRefused');
  }
}

/**
 * Sealed, waiting to be sealed, or sealed with nothing in it; or changed since, as OctaP's daily
 * check found. A day sealed in the second format
 * also counts its voucher writes (`voucherCount`; null on the first format), so a day with only
 * voucher activity is not "No activity".
 */
export function dayStatus(
  day: Pick<EvidencePeriodSummary, 'status' | 'ledgerCount' | 'auditCount'> & {
    voucherCount?: number | null;
    checkResult?: EvidencePeriodSummary['checkResult'];
  },
): { label: string; tone: string } {
  if (day.checkResult === 'MISMATCH')
    return { label: t('audit.audit.changedAfterSealing'), tone: 'badge-error' };
  if (day.status === 'SEALING')
    return { label: t('audit.audit.waitingToBeSealed'), tone: 'badge-warning' };
  if (day.ledgerCount + day.auditCount + (day.voucherCount ?? 0) === 0)
    return { label: t('audit.audit.noActivity'), tone: 'badge-ghost' };
  return { label: t('audit.audit.sealed'), tone: 'badge-info' };
}

/* ------------------------------------------------------------------ Trace and MCP in the history */

/** An audit row as the history needs it: its target, request and changes. */
interface AuditRowLike {
  action: string;
  target: { type: string; id: string | null };
  requestId: string | null;
  changes: Record<string, unknown> | null;
}

/** The audit action Core writes before the first change an MCP tool call makes (OCT-437). */
export const MCP_TOOL_CALL_ACTION = 'mcp.tool_call_made';

/**
 * What a row's Trace follows: the transaction or member's voucher it changed, or the copy a
 * `voucher.given` row names. `null` for a row about anything else, which no trace follows.
 */
export function traceKeyOfAudit(row: AuditRowLike): string | null {
  if (
    (row.target.type === 'loyalty_transaction' || row.target.type === 'voucher_ownership') &&
    row.target.id
  )
    return row.target.id;
  const copy = row.changes?.voucherOwnershipId;
  return typeof copy === 'string' && copy ? copy : null;
}

/** The AI app and tool an MCP tool call names, shown as a badge on the changes it made. */
export interface McpVia {
  client: string;
  tool: string;
}

/**
 * A change an AI app made, among the tool calls in MCP → Activity: that person's calls with that
 * tool on that UTC day. Null for a row no person made.
 */
export function mcpCallsSearch(row: {
  actor: { type: string; id: string | null };
  occurredAt: string;
  via?: McpVia;
}): string | null {
  if (!row.via || row.actor.type !== 'USER' || !row.actor.id) return null;
  const day = utcDay(row.occurredAt);
  return `?${new URLSearchParams({
    tab: 'activity',
    userId: row.actor.id,
    ...(row.via.tool ? { tool: row.via.tool } : {}),
    from: day,
    to: day,
  })}`;
}

/**
 * The history without its `mcp.tool_call_made` rows: each one becomes a "via Claude Code" badge on
 * the changes of its request, instead of a cryptic row of its own. A marker whose changes are not
 * on this page stays a row, so nothing is hidden.
 */
export function foldMcpCalls<T extends AuditRowLike>(rows: T[]): Array<T & { via?: McpVia }> {
  const via = new Map<string, McpVia>();
  for (const row of rows)
    if (row.action === MCP_TOOL_CALL_ACTION && row.requestId)
      via.set(row.requestId, {
        client: typeof row.changes?.client === 'string' ? row.changes.client : 'MCP client',
        tool: typeof row.changes?.tool === 'string' ? row.changes.tool : '',
      });
  const explained = new Set(
    rows
      .filter(
        (row) => row.action !== MCP_TOOL_CALL_ACTION && row.requestId && via.has(row.requestId),
      )
      .map((row) => row.requestId!),
  );
  return rows
    .filter(
      (row) =>
        !(row.action === MCP_TOOL_CALL_ACTION && row.requestId && explained.has(row.requestId)),
    )
    .map((row) =>
      row.action !== MCP_TOOL_CALL_ACTION && row.requestId && via.has(row.requestId)
        ? { ...row, via: via.get(row.requestId)! }
        : row,
    );
}

/** One fact a sealed day holds, as the day's panel lists it, with the key its trace follows. */
export interface SealedFact {
  traceKey: string;
  kind: 'transaction' | 'voucher';
  /** Core's type: `EARN`, `REDEEM`… for a transaction, `CLAIM`, `GRANT`, `USE` or `REFUND` for a voucher copy. */
  type: string;
  points: number | null;
  memberId: string;
  confirmedAt: string;
}

/** As many facts as the panel lists; the auditor's file holds them all. */
export const SEALED_FACTS_SHOWN = 100;

/**
 * What a sealed day holds, oldest confirmation first: its transactions, and on days sealed in the
 * second format its voucher writes too. A voucher write a transaction already carries (a paid
 * claim) is listed once, by its copy.
 */
export function sealedFacts(bundle: {
  ledger: Array<{
    id: string;
    type: string;
    pointsAmount: number;
    memberId: string;
    confirmedAt: string;
  }>;
  vouchers?: Array<{
    kind: string;
    voucherCopyId: string;
    memberId: string;
    transactionId: string | null;
    confirmedAt: string;
  }>;
}): SealedFact[] {
  const vouchers = bundle.vouchers ?? [];
  const carried = new Set(vouchers.map((fact) => fact.transactionId).filter(Boolean));
  // A paid claim is listed by its copy, with the points its transaction took.
  const pointsOf = new Map(bundle.ledger.map((fact) => [fact.id, fact.pointsAmount]));
  return [
    ...bundle.ledger
      .filter((fact) => !carried.has(fact.id))
      .map((fact) => ({
        traceKey: fact.id,
        kind: 'transaction' as const,
        type: fact.type,
        points: fact.pointsAmount,
        memberId: fact.memberId,
        confirmedAt: fact.confirmedAt,
      })),
    ...vouchers.map((fact) => ({
      traceKey: fact.voucherCopyId,
      kind: 'voucher' as const,
      type: fact.kind,
      points: fact.transactionId ? (pointsOf.get(fact.transactionId) ?? null) : null,
      memberId: fact.memberId,
      confirmedAt: fact.confirmedAt,
    })),
  ].sort((a, b) => a.confirmedAt.localeCompare(b.confirmedAt));
}

import { ACTION_FILTERS, actionLabel } from '@octap/shared/audit-log';
import { dateFormat, fmt, t } from '@octap/shared/i18n';
/**
 * Background exports: a file over Core's streaming limit, written in the background and kept
 * for a day. Pure helpers for the Exports page and the export buttons.
 */

export type ExportDataset =
  'transactions' | 'members' | 'vouchers' | 'program-report' | 'audit-log';
export type ExportJobStatus = 'QUEUED' | 'RUNNING' | 'READY' | 'FAILED' | 'EXPIRED';

/** Core's `ExportJob`, the fields the console shows. */
export interface ExportJob {
  id: string;
  dataset: ExportDataset;
  filters: Record<string, string>;
  status: ExportJobStatus;
  rows: number;
  sizeBytes: number | null;
  filename: string;
  error: string | null;
  requestedBy: { id: string; name: string | null } | null;
  createdAt: string;
  finishedAt: string | null;
  expiresAt: string | null;
}

/** Core lets only the Owner export these: members' contact details, and who did what. */
export const OWNER_ONLY: ReadonlySet<ExportDataset> = new Set(['members', 'audit-log']);

export const DATASET_LABELS: Record<ExportDataset, string> = {
  get transactions() {
    return t('exports.jobs.transactions');
  },
  get members() {
    return t('exports.jobs.members');
  },
  get vouchers() {
    return t('exports.jobs.voucherClaims');
  },

  get 'program-report'() {
    return t('exports.jobs.dailyProgramReport');
  },

  get 'audit-log'() {
    return t('exports.jobs.auditLog');
  },
};

/** Core's code for a file too large to stream: run it in the background instead. */
export const EXPORT_TOO_LARGE = 'EXPORT_TOO_LARGE';

/** Whether an SDK error is Core refusing a streamed export as too large (`OctapError.body.error`). */
export function isTooLarge(error: unknown): boolean {
  const body = (error as { body?: unknown } | null)?.body;
  return (
    typeof body === 'object' &&
    body !== null &&
    (body as { error?: unknown }).error === EXPORT_TOO_LARGE
  );
}

/** A READY job past its expiry reads as EXPIRED before Core's sweep marks it. */
export function statusOf(
  job: Pick<ExportJob, 'status' | 'expiresAt'>,
  now: number,
): ExportJobStatus {
  return job.status === 'READY' && job.expiresAt && Date.parse(job.expiresAt) <= now
    ? 'EXPIRED'
    : job.status;
}

/** Still being written: the list polls while any is. */
export const isActive = (job: Pick<ExportJob, 'status'>) =>
  job.status === 'QUEUED' || job.status === 'RUNNING';

export const STATUS_LABELS: Record<ExportJobStatus, string> = {
  get QUEUED() {
    return t('exports.jobs.waiting');
  },
  get RUNNING() {
    return t('exports.jobs.preparing');
  },
  get READY() {
    return t('exports.jobs.ready');
  },
  get FAILED() {
    return t('exports.jobs.failed');
  },
  get EXPIRED() {
    return t('exports.jobs.expired');
  },
};

export const STATUS_TONES: Record<ExportJobStatus, string> = {
  QUEUED: 'badge-info',
  RUNNING: 'badge-info',
  READY: 'badge-success',
  FAILED: 'badge-error',
  EXPIRED: 'badge-ghost',
};

const DAY = () => dateFormat({ day: 'numeric', month: 'short', year: 'numeric' });

/** The filters in words: the dates (in the viewer's time zone), then the rest. */
export function filtersSummary(job: Pick<ExportJob, 'dataset' | 'filters'>): string {
  const { from, to, type, status, memberId, action } = job.filters;
  const parts: string[] = [];
  if (job.dataset === 'members') parts.push(t('exports.jobs.everyMember'));
  else if (from && to)
    parts.push(`${DAY().format(new Date(from))} – ${DAY().format(new Date(to))}`);
  // Core's codes, in the words the status badges use.
  if (type)
    parts.push(t(`components.status.${type.toLowerCase()}`, { defaultValue: capitalize(type) }));
  if (status)
    parts.push(
      t(`components.status.${status.toLowerCase()}`, { defaultValue: capitalize(status) }),
    );
  if (memberId) parts.push(t('exports.jobs.oneMember'));
  // A family filter (`voucher.`) by the name the audit log's filter gives it, else the action.
  if (action)
    parts.push(
      ACTION_FILTERS.find((family) => family.value === action)?.label ?? actionLabel(action),
    );
  return parts.join(' · ') || t('exports.jobs.noFilters');
}

/** 1,234 B, 12.3 KB, 4.5 MB. */
export function formatBytes(bytes: number | null): string {
  if (bytes === null) return '—';
  if (bytes < 1024) return `${fmt.number(bytes)} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

const capitalize = (value: string) => value.charAt(0) + value.slice(1).toLowerCase();

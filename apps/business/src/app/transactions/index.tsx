import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CaretRight, Flask, Path, X } from 'phosphor-react';
import type { LoyaltyTxStatus, LoyaltyTxType } from '@octap/internal-sdk';
import { Button, ConfirmDialog, createColumnHelper, Table } from '@octap/shared/components';
import {
  EvidenceMarker,
  extraPoints,
  failureReason,
  transactionState,
  useEvidenceLink,
} from '@octap/shared/evidence';
import { ErrorState, PageHeader, StatusBadge } from '@/components/shared/Display';
import { useTellAssistant } from '@/app/assistant/hooks/usePageShowing';
import { useResetSandbox } from '@/app/sandbox/useSandbox';
import { ExportButton } from '@/app/exports/ExportControls';
import { Segmented } from '@/components/shared/Controls';
import { MemberPanel } from '@/app/members/components/MemberPanel';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { useCampaigns } from '@/app/campaigns/hooks/useCampaigns';
import { campaignPath, memberPath } from '@/app/organization/utils';
import { useUrlFilters } from '@/utils/useUrlFilters';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import { ActivityHeatmap } from './components/ActivityHeatmap';
import {
  ALL_TIME,
  hasTransactionFilters,
  NO_TRANSACTION_FILTERS,
  RANGE_PRESETS,
  rangeDayLabel,
  rangeSpanLabel,
  readTransactionFilters,
  TRANSACTION_PARAMS,
  transactionParams,
  TX_LABEL,
  TX_STATUSES,
  TX_STATUS_LABEL,
  TX_TYPES,
  type RangePreset,
  type TransactionFilters,
} from './domain/transactions';
import {
  PAGE_SIZE,
  useMemberNames,
  useTransactions,
  type Transaction,
} from './hooks/useTransactions';
import { Loader } from '@/components/shared/Loader';
import { useTraceLink } from '@/app/trace/hooks/useTraceLink';

const column = createColumnHelper<Transaction>();

/** What the sandbox is, and its reset: every sandbox balance and transaction, gone. */
function SandboxNotice() {
  const [confirm, setConfirm] = useState(false);
  const reset = useResetSandbox();
  return (
    <div role="status" className="alert alert-info alert-soft text-sm">
      <Flask size={18} aria-hidden />
      <span className="flex-1">
        What your sandbox API keys and the console&apos;s test buttons did. Nothing here reaches a
        member&apos;s real balance or your webhooks, and none of it is verified.
      </span>
      <Button className="btn-sm" onClick={() => setConfirm(true)}>
        Reset sandbox
      </Button>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Reset the sandbox?"
        description="Every sandbox balance and transaction is deleted, for every member. Live points are not touched. The reset is recorded in your audit log."
        confirmLabel="Reset sandbox"
        tone="warning"
        loading={reset.isPending}
        onConfirm={() => reset.mutate(undefined, { onSuccess: () => setConfirm(false) })}
      />
    </div>
  );
}

/** The filters in words, for the assistant. */
function describeFilters({
  type,
  status,
  range,
  memberId,
  campaignId,
  sandbox,
}: TransactionFilters): string {
  return [
    sandbox && 'Sandbox history (test activity, not real balances)',
    memberId && `one member (${memberId})`,
    campaignId && !sandbox && `earns boosted by one campaign (${campaignId})`,
    type ? `Type ${TX_LABEL[type]}` : 'All types',
    status ? `status ${TX_STATUS_LABEL[status]}` : 'all statuses',
    'day' in range
      ? `on ${new Date(range.day).toISOString().slice(0, 10)} (UTC)`
      : 'from' in range
        ? `${rangeSpanLabel(range)} (UTC)`
        : RANGE_PRESETS.find(({ value }) => value === range.preset)?.label.toLowerCase(),
  ]
    .filter(Boolean)
    .join(', ');
}

/** Actual points once known; an unconfirmed earn shows its estimate. */
function Points({ tx }: { tx: Transaction }) {
  if (tx.pointsAmount !== null) return <>{fmtNumber(tx.pointsAmount)}</>;
  if (tx.estimatedPoints != null)
    return (
      <span title="Estimated until the chain confirms it">~{fmtNumber(tx.estimatedPoints)}</span>
    );
  return <span className="opacity-50">Unknown</span>;
}

/** The member the list is narrowed to, by name once known, with a way back to everyone. */
function MemberFilter({ memberId, onClear }: { memberId: string; onClear: () => void }) {
  const { slug } = useOrganization();
  const name = useMemberNames([memberId]).get(memberId);
  return (
    <span className="badge badge-soft badge-primary h-auto gap-1 py-1">
      Member:{' '}
      <Link className="link font-medium" to={memberPath(slug, memberId)}>
        {name ?? `${memberId.slice(0, 8)}…`}
      </Link>
      <button
        type="button"
        aria-label="Show every member"
        className="ml-1 cursor-pointer"
        onClick={onClear}
      >
        <X size={12} aria-hidden />
      </button>
    </span>
  );
}

/**
 * Every points transaction in the organization, newest first. The filters live in the URL
 * (`?member=`, `?type=`, `?status=`, `?range=`, `?day=`, `?from=`/`?to=`), so other pages link to a narrowed list;
 * Core filters and pages it. Opening a row shows that member in a side panel.
 */
export default function TransactionsPage() {
  const url = useUrlFilters(TRANSACTION_PARAMS);
  const filters = readTransactionFilters(url.values);
  // Pages belong to one set of filters: new filters start again at the first page.
  const filterKey = JSON.stringify(transactionParams(filters));
  const [paging, setPaging] = useState({ key: filterKey, cursors: [''] });
  const cursors = paging.key === filterKey ? paging.cursors : [''];
  const setCursors = (change: (stack: string[]) => string[]) =>
    setPaging({ key: filterKey, cursors: change(cursors) });
  const [trigger, setTrigger] = useState<'previous' | 'next' | null>(null);
  // The panel keeps the last member while it slides away; `panelOpen` alone closes it.
  const [memberId, setMemberId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const list = useTransactions(filters, cursors.at(-1)!);
  useTellAssistant(describeFilters(filters));
  const rows = list.data?.items;
  const names = useMemberNames(rows?.map((tx) => tx.organizationEndUserId) ?? []);
  const pickedDay = 'day' in filters.range ? filters.range.day : null;
  const filtered = hasTransactionFilters(filters);
  const loadingBy = (control: 'previous' | 'next') =>
    list.isFetching && list.isPlaceholderData && trigger === control;

  const { slug } = useOrganization();
  // Archived campaigns too: an old earn can name one that has ended.
  const campaigns = useCampaigns(true);
  const campaignNames = useMemo(
    () => new Map((campaigns.data ?? []).map((campaign) => [campaign.id, campaign.name])),
    [campaigns.data],
  );

  const { open: openEvidence } = useEvidenceLink();
  const traceTo = useTraceLink();
  const openMember = (id: string) => {
    setMemberId(id);
    setPanelOpen(true);
  };
  // A row opens its proof of points. One with nothing to prove (an expiry, the sandbox) opens its member.
  const openRow = (tx: Transaction) =>
    transactionState(tx)
      ? openEvidence({ kind: 'transaction', transactionId: tx.id })
      : openMember(tx.organizationEndUserId);
  const filter = (next: TransactionFilters) => {
    setTrigger(null);
    url.set(transactionParams(next));
  };

  const allColumns = useMemo(
    () => [
      column.accessor((tx) => TX_LABEL[tx.transactionType] ?? tx.transactionType, {
        id: 'type',
        header: 'Type',
        size: 160,
        cell: ({ row, getValue }) => (
          <span className="flex items-center gap-2">
            <span className="font-medium">{getValue()}</span>
            {/* In the Sandbox view the whole list is sandbox: no badge on every row. */}
            {row.original.isSandbox && !filters.sandbox && (
              <span className="badge badge-soft badge-info badge-sm">Sandbox</span>
            )}
          </span>
        ),
      }),
      column.accessor((tx) => names.get(tx.organizationEndUserId) ?? tx.organizationEndUserId, {
        id: 'member',
        header: 'Member',
        size: 260,
        cell: ({ row }) => {
          const name = names.get(row.original.organizationEndUserId);
          // The row opens the proof, so the member is its own target.
          return (
            <button
              type="button"
              className={cn(
                'link block max-w-full truncate text-left link-hover',
                !name && 'font-mono text-xs opacity-60',
              )}
              onClick={(event) => {
                event.stopPropagation();
                openMember(row.original.organizationEndUserId);
              }}
            >
              {name ?? row.original.organizationEndUserId}
            </button>
          );
        },
      }),
      column.accessor((tx) => tx.pointsAmount ?? tx.estimatedPoints ?? 0, {
        id: 'points',
        header: 'Points',
        // Room for a boost line with its campaign's name.
        size: 200,
        cell: ({ row }) => {
          const boost = extraPoints(row.original);
          return (
            <span className="block text-right font-mono tabular-nums">
              <Points tx={row.original} />
              {boost && (
                <span
                  className="block truncate font-sans text-xs"
                  title="Extra points from the member's level or a campaign"
                >
                  <span className="opacity-60">{boost.text}</span>
                  {boost.campaignId && (
                    <>
                      <span className="opacity-60"> · </span>
                      <Link
                        className="link"
                        to={campaignPath(slug, boost.campaignId)}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {campaignNames.get(boost.campaignId) ?? 'Campaign'}
                      </Link>
                    </>
                  )}
                </span>
              )}
            </span>
          );
        },
      }),
      column.accessor('status', {
        header: 'Status',
        size: 160,
        cell: ({ row, getValue }) => {
          const failure = failureReason(row.original);
          return (
            <span className="flex flex-col items-start gap-0.5">
              <StatusBadge status={getValue().toLowerCase()} />
              {failure && (
                <span className="max-w-full truncate text-xs text-error" title={failure.detail}>
                  {failure.label}
                </span>
              )}
            </span>
          );
        },
      }),
      column.accessor((tx) => Date.parse(tx.createdAt), {
        id: 'created',
        header: 'Date',
        size: 180,
        cell: ({ row }) => <span className="text-sm">{fmtDateTime(row.original.createdAt)}</span>,
      }),
      column.display({
        id: 'ledger',
        header: 'Verified',
        size: 200,
        enableSorting: false,
        cell: ({ row }) => {
          const state = transactionState(row.original);
          // An expiry never goes to the ledger: nothing to show, rather than a "no".
          return (
            <span className="flex items-center gap-1">
              {/* The row opens the proof: the trace is its own target. */}
              <Link
                to={traceTo(row.original.id)}
                onClick={(event) => event.stopPropagation()}
                className="btn btn-ghost btn-xs btn-square min-w-0"
                aria-label="Trace this transaction"
                title="Trace this transaction"
              >
                <Path size={14} aria-hidden />
              </Link>
              {state && (
                <EvidenceMarker
                  state={state}
                  onOpen={() =>
                    openEvidence({ kind: 'transaction', transactionId: row.original.id })
                  }
                />
              )}
            </span>
          );
        },
      }),
      column.display({
        id: 'open',
        size: 48,
        enableSorting: false,
        cell: () => (
          <span className="flex justify-end pr-2 opacity-50">
            <CaretRight size={16} aria-hidden />
          </span>
        ),
      }),
    ],
    [names, openEvidence, slug, campaignNames, filters.sandbox, traceTo],
  );
  // The sandbox never reaches the public ledger: no Ledger column there.
  const columns = useMemo(
    () => (filters.sandbox ? allColumns.filter((col) => col.id !== 'ledger') : allColumns),
    [allColumns, filters.sandbox],
  );

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-6">
        <PageHeader
          title="Transactions"
          description={
            filters.sandbox
              ? 'Test activity from your sandbox keys and the console, newest first.'
              : 'Every time members earn, redeem or lose points, newest first.'
          }
          // The export is the live history: the sandbox has none.
          actions={!filters.sandbox && <ExportButton dataset="transactions" />}
        />

        {/* Live activity only: the sandbox has no daily totals. */}
        {!filters.sandbox && (
          <ActivityHeatmap
            selectedDay={pickedDay}
            // Picking the selected day again goes back to all time.
            onSelectDay={(day) =>
              filter({ ...filters, range: day === pickedDay ? ALL_TIME : { day } })
            }
            className="mt-4"
          />
        )}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1 text-sm">
          History
          <Segmented
            size="md"
            value={filters.sandbox ? 'sandbox' : 'live'}
            onValueChange={(next) =>
              filter({
                ...filters,
                sandbox: next === 'sandbox',
                // The sandbox keeps no campaign.
                campaignId: next === 'sandbox' ? '' : filters.campaignId,
              })
            }
            options={[
              { value: 'live', label: 'Live' },
              { value: 'sandbox', label: 'Sandbox' },
            ]}
          />
        </div>
        <label className="flex flex-col gap-1 text-sm">
          Type
          <select
            className="select w-48"
            value={filters.type}
            onChange={(event) =>
              filter({ ...filters, type: event.target.value as LoyaltyTxType | '' })
            }
          >
            <option value="">All types</option>
            {TX_TYPES.map((type) => (
              <option key={type} value={type}>
                {TX_LABEL[type]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Status
          <select
            className="select w-48"
            value={filters.status}
            onChange={(event) =>
              filter({ ...filters, status: event.target.value as LoyaltyTxStatus | '' })
            }
          >
            <option value="">All statuses</option>
            {TX_STATUSES.map((status) => (
              <option key={status} value={status}>
                {TX_STATUS_LABEL[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Range
          <select
            className="select w-auto min-w-48"
            value={
              pickedDay !== null
                ? 'day'
                : 'from' in filters.range
                  ? 'span'
                  : 'preset' in filters.range
                    ? filters.range.preset
                    : 'all'
            }
            onChange={(event) =>
              event.target.value !== 'day' &&
              event.target.value !== 'span' &&
              filter({ ...filters, range: { preset: event.target.value as RangePreset } })
            }
          >
            {RANGE_PRESETS.map((preset) => (
              <option key={preset.value} value={preset.value}>
                {preset.label}
              </option>
            ))}
            {/* A day picked on the activity heatmap. */}
            {pickedDay !== null && <option value="day">{rangeDayLabel.format(pickedDay)}</option>}
            {/* A span of days a link asked for, such as an Insights period. */}
            {'from' in filters.range && (
              <option value="span">{rangeSpanLabel(filters.range)}</option>
            )}
          </select>
        </label>
        {filtered && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => filter({ ...NO_TRANSACTION_FILTERS, sandbox: filters.sandbox })}
          >
            Clear
          </button>
        )}
      </div>
      {filters.sandbox && <SandboxNotice />}
      {(filters.memberId || (filters.campaignId && !filters.sandbox)) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {filters.memberId && (
            <MemberFilter
              memberId={filters.memberId}
              onClear={() => filter({ ...filters, memberId: '' })}
            />
          )}
          {/* The sandbox keeps no campaign: the chip and the filter are the live history's. */}
          {filters.campaignId && !filters.sandbox && (
            <span className="badge badge-soft badge-primary h-auto gap-1 py-1">
              Campaign:{' '}
              <Link className="link font-medium" to={campaignPath(slug, filters.campaignId)}>
                {campaignNames.get(filters.campaignId) ?? `${filters.campaignId.slice(0, 8)}…`}
              </Link>
              <button
                type="button"
                aria-label="Show every campaign's transactions"
                className="ml-1 cursor-pointer"
                onClick={() => filter({ ...filters, campaignId: '' })}
              >
                <X size={12} aria-hidden />
              </button>
            </span>
          )}
        </div>
      )}

      {list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : !rows || list.isPlaceholderData ? (
        <Loader
          variant="loading2"
          size="lg"
          block
          className="min-h-64"
          showLabel
          label="Fetching the latest transactions for you"
        />
      ) : (
        <div className="animate-reveal">
          <Table
            data={rows}
            columns={columns}
            emptyMessage={
              filtered
                ? 'No transactions match these filters.'
                : filters.sandbox
                  ? "The sandbox is empty. Try a sandbox earn from a member's panel, or call the API with a sandbox key."
                  : 'No points activity yet.'
            }
            rowProps={(tx) => ({
              tabIndex: 0,
              className: 'cursor-pointer hover:bg-primary/5 focus-visible:outline-primary',
              onClick: () => openRow(tx),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  openRow(tx);
                }
              },
            })}
          />
        </div>
      )}

      {rows && (cursors.length > 1 || list.data?.nextCursor) && (
        <nav aria-label="Transaction pages" className="flex items-center justify-between gap-3">
          <span className="text-sm opacity-60">
            Page {cursors.length}, {PAGE_SIZE} per page
          </span>
          <div className="flex gap-2">
            <Button
              className="btn-sm"
              disabled={cursors.length === 1 || list.isFetching}
              loading={loadingBy('previous')}
              onClick={() => {
                setTrigger('previous');
                setCursors((stack) => stack.slice(0, -1));
              }}
            >
              Previous
            </Button>
            <Button
              className="btn-sm"
              disabled={!list.data?.nextCursor || list.isFetching}
              loading={loadingBy('next')}
              onClick={() => {
                setTrigger('next');
                setCursors((stack) => [...stack, list.data!.nextCursor!]);
              }}
            >
              Next
            </Button>
          </div>
        </nav>
      )}

      <MemberPanel open={panelOpen} memberId={memberId} onClose={() => setPanelOpen(false)} />
    </>
  );
}

import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { CaretRight, Flask, MagnifyingGlass, X } from 'phosphor-react';
import type { LoyaltyTxStatus, LoyaltyTxType } from '@octap/internal-sdk';
import { Button, ConfirmDialog, createColumnHelper, Table, Select } from '@octap/shared/components';
import {
  EVIDENCE_STATES,
  EvidenceMarker,
  extraPoints,
  failureReason,
  pendingReason,
  transactionState,
  useEvidenceLink,
} from '@octap/shared/evidence';
import { ErrorState, PageHeader, StatusBadge } from '@/components/shared/Display';
import { useTellAssistant } from '@/app/assistant/hooks/usePageShowing';
import { useResetSandbox } from '@/app/sandbox/useSandbox';
import { ExportButton } from '@/app/exports/ExportControls';
import { Segmented } from '@/components/shared/Controls';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { useCampaigns } from '@/app/campaigns/hooks/useCampaigns';
import { campaignPath, memberPath } from '@/app/organization/utils';
import { useCameFrom } from '@/app/workspace/cameFrom';
import { useListPaging } from '@/utils/useListPaging';
import { useUrlFilters } from '@/utils/useUrlFilters';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import { ActivityHeatmap } from './components/ActivityHeatmap';
import {
  ALL_TIME,
  hasTransactionFilters,
  MAX_ORDER_NUMBER,
  NO_TRANSACTION_FILTERS,
  RANGE_PRESETS,
  rangeDayLabel,
  rangeSpanLabel,
  readTransactionFilters,
  rowOpens,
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
import { useTraceLink, useTrailState } from '@/app/trace/hooks/useTraceLink';
import { useApiKeys } from '@/app/api-keys/hooks/useApiKeys';
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

const column = createColumnHelper<Transaction>();

/** What the sandbox is, and its reset: every sandbox balance and transaction, gone. */
function SandboxNotice() {
  const [confirm, setConfirm] = useState(false);
  const reset = useResetSandbox();
  return (
    <div role="status" className="alert alert-info alert-soft text-sm">
      <Flask size={18} aria-hidden />
      <span className="flex-1">{t('transactions.transactions.whatYourSandboxApiKeysAnd')}</span>
      <Button className="btn-sm" onClick={() => setConfirm(true)}>
        {t('transactions.transactions.resetSandbox')}
      </Button>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t('transactions.transactions.resetTheSandbox')}
        description={t('transactions.transactions.everySandboxBalanceAndTransactionIs')}
        confirmLabel={t('transactions.transactions.resetSandbox')}
        tone="warning"
        loading={reset.isPending}
        onConfirm={() => reset.mutate(undefined, { onSuccess: () => setConfirm(false) })}
      />
    </div>
  );
}

/** The chip of the key the list is narrowed to, by its name, with a way back to every key. */
function KeyFilter({ credentialId, onClear }: { credentialId: string; onClear: () => void }) {
  const keys = useApiKeys();
  const key = keys.data?.find((candidate) => candidate.id === credentialId);
  return (
    <span className="badge badge-soft badge-primary h-auto gap-1 py-1">
      {t('transactions.transactions.apiKey')}{' '}
      <span className="font-medium">
        {key ? `${key.name} (${key.keyPrefix}…)` : `${credentialId.slice(0, 8)}…`}
      </span>
      <button
        type="button"
        aria-label={t('transactions.transactions.showEveryKeysTransactions')}
        className="ml-1 cursor-pointer"
        onClick={onClear}
      >
        <X size={12} aria-hidden />
      </button>
    </span>
  );
}

/** The filters in words, for the assistant. */
function describeFilters({
  type,
  status,
  range,
  memberId,
  campaignId,
  credentialId,
  receiptReference,
  sandbox,
}: TransactionFilters): string {
  return [
    sandbox && t('transactions.transactions.sandboxHistoryTestActivityNotReal'),
    memberId &&
      t('transactions.transactions.oneMemberMemberid', {
        memberId: memberId,
      }),
    campaignId &&
      !sandbox &&
      t('transactions.transactions.earnsBoostedByOneCampaignCampaignid', {
        campaignId: campaignId,
      }),
    credentialId && t('transactions.transactions.writtenByOneKey', { credentialId }),
    receiptReference && t('transactions.transactions.oneOrder', { order: receiptReference }),
    type
      ? t('transactions.transactions.typeType', {
          type: TX_LABEL[type],
        })
      : t('transactions.transactions.allTypes'),
    status
      ? t('transactions.transactions.statusIs', { status: TX_STATUS_LABEL[status] })
      : t('transactions.transactions.allStatusesLower'),
    'day' in range
      ? t('transactions.transactions.onDayUtc', {
          day: new Date(range.day).toISOString().slice(0, 10),
        })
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
      <span title={t('transactions.transactions.estimatedUntilTheChainConfirmsIt')}>
        ~{fmtNumber(tx.estimatedPoints)}
      </span>
    );
  return <span className="opacity-50">{t('transactions.transactions.unknown')}</span>;
}

/** The member the list is narrowed to, by name once known, with a way back to everyone. */
/** One order number, exact: applied on Enter or when the field loses focus; empty shows every order. */
function OrderNumberFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [shown, setShown] = useState(value);
  // A filter changed from elsewhere (Clear, a link) shows in the field.
  if (value !== shown) {
    setShown(value);
    setDraft(value);
  }
  const apply = () => {
    const next = draft.trim().slice(0, MAX_ORDER_NUMBER);
    if (next !== value) onChange(next);
  };
  return (
    <form
      className="flex flex-col gap-1 text-sm"
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
    >
      <label htmlFor="transactions-order-number">
        {t('transactions.transactions.orderNumber')}
      </label>
      <span className="input w-56 font-normal">
        <MagnifyingGlass size={16} className="opacity-50" aria-hidden />
        <input
          id="transactions-order-number"
          type="search"
          maxLength={MAX_ORDER_NUMBER}
          placeholder={t('transactions.transactions.exactOrderNumber')}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={apply}
        />
      </span>
    </form>
  );
}

function MemberFilter({ memberId, onClear }: { memberId: string; onClear: () => void }) {
  const { slug } = useOrganization();
  const cameFrom = useCameFrom();
  const name = useMemberNames([memberId]).get(memberId);
  return (
    <span className="badge badge-soft badge-primary h-auto gap-1 py-1">
      {t('transactions.transactions.member')}{' '}
      <Link className="link font-medium" to={memberPath(slug, memberId)} state={cameFrom}>
        {name ?? `${memberId.slice(0, 8)}…`}
      </Link>
      <button
        type="button"
        aria-label={t('transactions.transactions.showEveryMember')}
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
 * Core filters and pages it. A row opens its trace; its member opens
 * on their own page.
 */
export default function TransactionsPage() {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const url = useUrlFilters(TRANSACTION_PARAMS);
  const filters = readTransactionFilters(url.values);
  // Pages belong to one set of filters: new filters start again at the first page.
  const filterKey = JSON.stringify(transactionParams(filters));
  const { cursors, setCursors } = useListPaging(filterKey);
  const [trigger, setTrigger] = useState<'previous' | 'next' | null>(null);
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
  const navigate = useNavigate();
  // A member opens on their own page for now (the side panel is kept for later); its Back returns
  // to this view, filters and page included.
  const cameFrom = useCameFrom();
  const traceTo = useTraceLink();
  const trail = useTrailState();
  // A row opens its trace; the Verified badge opens its proof.
  const openRow = (tx: Transaction) =>
    rowOpens({ isSandbox: filters.sandbox || tx.isSandbox }) === 'trace'
      ? navigate(traceTo(tx.id), { state: trail })
      : navigate(memberPath(slug, tx.organizationEndUserId), { state: cameFrom });
  const filter = (next: TransactionFilters) => {
    setTrigger(null);
    url.set(transactionParams(next));
  };

  const allColumns = useMemo(
    () => [
      column.accessor((tx) => TX_LABEL[tx.transactionType] ?? tx.transactionType, {
        id: 'type',
        header: t('transactions.transactions.type'),
        size: 160,
        cell: ({ row, getValue }) => (
          <span className="flex items-center gap-2">
            <span className="font-medium">{getValue()}</span>
            {/* In the Sandbox view the whole list is sandbox: no badge on every row. */}
            {row.original.isSandbox && !filters.sandbox && (
              <span className="badge badge-soft badge-info badge-sm">
                {t('transactions.transactions.sandbox')}
              </span>
            )}
          </span>
        ),
      }),
      column.accessor((tx) => names.get(tx.organizationEndUserId) ?? tx.organizationEndUserId, {
        id: 'member',
        header: t('transactions.transactions.member2'),
        size: 260,
        cell: ({ row }) => {
          const name = names.get(row.original.organizationEndUserId);
          // The row opens the trace, so the member is its own target.
          return (
            <Link
              to={memberPath(slug, row.original.organizationEndUserId)}
              state={cameFrom}
              className={cn(
                'link block max-w-full truncate text-left link-hover',
                !name && 'font-mono text-xs opacity-60',
              )}
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              {name ?? row.original.organizationEndUserId}
            </Link>
          );
        },
      }),
      column.accessor((tx) => tx.pointsAmount ?? tx.estimatedPoints ?? 0, {
        id: 'points',
        header: t('transactions.transactions.points'),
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
                  title={t('transactions.transactions.extraPointsFromTheMembersLevel')}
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
                        {campaignNames.get(boost.campaignId) ??
                          t('transactions.transactions.campaign2')}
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
        header: t('transactions.transactions.status'),
        size: 240,
        cell: ({ row, getValue }) => {
          const failure = failureReason(row.original);
          const waiting = pendingReason(row.original);
          // The sandbox never reaches the public ledger: no seal and no trace there.
          const state = filters.sandbox ? null : transactionState(row.original);
          // Confirmed and verified say one thing: the seal alone. Anything else shows both, so a
          // confirmed row still being verified, or a failed one, reads as such.
          const sealedOnly = getValue() === 'CONFIRMED' && !!state && EVIDENCE_STATES[state].proven;
          return (
            <span className="flex flex-col items-start gap-0.5">
              <span className="flex items-center gap-1">
                {!sealedOnly && <StatusBadge status={getValue().toLowerCase()} />}
                {/* An expiry never goes to the ledger: nothing to show, rather than a "no". */}
                {state && (
                  <EvidenceMarker
                    state={state}
                    onOpen={() =>
                      openEvidence({ kind: 'transaction', transactionId: row.original.id })
                    }
                  />
                )}
              </span>
              {failure && (
                <span className="max-w-full truncate text-xs text-error" title={failure.detail}>
                  {failure.label}
                </span>
              )}
              {waiting && (
                <span className="max-w-full truncate text-xs opacity-70" title={waiting.detail}>
                  {waiting.label}
                </span>
              )}
            </span>
          );
        },
      }),
      column.accessor((tx) => Date.parse(tx.createdAt), {
        id: 'created',
        header: t('transactions.transactions.date'),
        size: 180,
        cell: ({ row }) => <span className="text-sm">{fmtDateTime(row.original.createdAt)}</span>,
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
    [names, openEvidence, cameFrom, slug, campaignNames, filters.sandbox, t],
  );
  const columns = allColumns;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-6">
        <PageHeader
          title={t('transactions.transactions.transactions')}
          description={
            filters.sandbox
              ? t('transactions.transactions.testActivityFromYourSandboxKeys')
              : t('transactions.transactions.everyPointsChangeForYourMembers')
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
          {t('transactions.transactions.history')}
          {/* As tall as the selects beside it. */}
          <Segmented
            size="md"
            fill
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
              { value: 'live', label: t('transactions.transactions.live') },
              { value: 'sandbox', label: t('transactions.transactions.sandbox') },
            ]}
          />
        </div>
        <OrderNumberFilter
          value={filters.receiptReference}
          onChange={(receiptReference) => filter({ ...filters, receiptReference })}
        />
        <label className="flex flex-col gap-1 text-sm">
          {t('transactions.transactions.type')}
          <Select
            className="w-48 font-normal"
            label={t('transactions.transactions.type')}
            filterDefault=""
            value={filters.type}
            onValueChange={(type) => filter({ ...filters, type })}
            options={[
              { value: '' as LoyaltyTxType | '', label: t('transactions.transactions.allTypes') },
              ...TX_TYPES.map((type) => ({
                value: type as LoyaltyTxType | '',
                label: TX_LABEL[type],
              })),
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('transactions.transactions.status')}
          <Select
            className="w-48 font-normal"
            label={t('transactions.transactions.status')}
            filterDefault=""
            value={filters.status}
            onValueChange={(status) => filter({ ...filters, status })}
            options={[
              {
                value: '' as LoyaltyTxStatus | '',
                label: t('transactions.transactions.allStatuses'),
              },
              ...TX_STATUSES.map((status) => ({
                value: status as LoyaltyTxStatus | '',
                label: TX_STATUS_LABEL[status],
              })),
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('transactions.transactions.range')}
          <Select
            className="w-auto min-w-48 font-normal"
            label={t('transactions.transactions.range')}
            value={
              pickedDay !== null
                ? 'day'
                : 'from' in filters.range
                  ? 'span'
                  : 'preset' in filters.range
                    ? filters.range.preset
                    : 'all'
            }
            onValueChange={(next: string) =>
              next !== 'day' &&
              next !== 'span' &&
              filter({ ...filters, range: { preset: next as RangePreset } })
            }
            options={[
              ...RANGE_PRESETS.map((preset) => ({
                value: preset.value as string,
                label: preset.label,
              })),
              // A day picked on the activity heatmap.
              ...(pickedDay !== null
                ? [{ value: 'day', label: rangeDayLabel().format(pickedDay) }]
                : []),
              // A span of days a link asked for, such as an Insights period.
              ...('from' in filters.range
                ? [{ value: 'span', label: rangeSpanLabel(filters.range) }]
                : []),
            ]}
          />
        </label>
        {filtered && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => filter({ ...NO_TRANSACTION_FILTERS, sandbox: filters.sandbox })}
          >
            {t('transactions.transactions.clear')}
          </button>
        )}
      </div>
      {filters.sandbox && <SandboxNotice />}
      {(filters.memberId || filters.credentialId || (filters.campaignId && !filters.sandbox)) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {filters.memberId && (
            <MemberFilter
              memberId={filters.memberId}
              onClear={() => filter({ ...filters, memberId: '' })}
            />
          )}
          {filters.credentialId && (
            <KeyFilter
              credentialId={filters.credentialId}
              onClear={() => filter({ ...filters, credentialId: '' })}
            />
          )}
          {/* The sandbox keeps no campaign: the chip and the filter are the live history's. */}
          {filters.campaignId && !filters.sandbox && (
            <span className="badge badge-soft badge-primary h-auto gap-1 py-1">
              {t('transactions.transactions.campaign')}{' '}
              <Link className="link font-medium" to={campaignPath(slug, filters.campaignId)}>
                {campaignNames.get(filters.campaignId) ?? `${filters.campaignId.slice(0, 8)}…`}
              </Link>
              <button
                type="button"
                aria-label={t('transactions.transactions.showEveryCampaignsTransactions')}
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
          label={t('transactions.transactions.fetchingTheLatestTransactionsForYou')}
        />
      ) : (
        <div className="animate-reveal">
          <Table
            data={rows}
            columns={columns}
            emptyMessage={
              filtered
                ? t('transactions.transactions.noTransactionsMatchTheseFilters')
                : filters.sandbox
                  ? t('transactions.transactions.theSandboxIsEmptyTryA')
                  : t('transactions.transactions.noPointsActivityYet')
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
        <nav
          aria-label={t('transactions.transactions.transactionPages')}
          className="flex items-center justify-between gap-3"
        >
          <span className="text-sm opacity-60">
            {t('transactions.transactions.pageLengthPageSizePerPage', {
              length: cursors.length,
              PAGE_SIZE: PAGE_SIZE,
            })}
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
              {t('transactions.transactions.previous')}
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
              {t('transactions.transactions.next')}
            </Button>
          </div>
        </nav>
      )}
    </>
  );
}

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTraceLink, useTrailState } from '@/app/trace/hooks/useTraceLink';
import { Tooltip } from '@base-ui/react/tooltip';
import {
  ArrowUpRight,
  CheckCircle,
  Copy,
  Gift,
  MagnifyingGlass,
  Path,
  Receipt,
  Ticket,
  User,
  type Icon,
} from 'phosphor-react';
import type { VoucherCopyDto } from '@octap/internal-sdk';
import { explorerUrl, useEvidenceLink, useLedgerNetwork } from '@octap/shared/evidence';
import {
  Button,
  createColumnHelper,
  notify,
  Table,
  useRowFlash,
  MoreMenu,
  type MenuAction,
} from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { memberPath } from '@/app/organization/utils';
import { useCameFrom } from '@/app/workspace/cameFrom';
import { EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { cn } from '@/utils/cn';
import { fmtDate, fmtNumber } from '@/utils/format';
import {
  changedCopies,
  chainMarks,
  COPY_FILTER_LABELS,
  COPY_STATUSES,
  copyStatusLabel,
  countOf,
  issuedViaLabel,
  STATUS_TONE,
  totalCopies,
  type CopyStatus,
} from '../domain/copies';
import type { Reward } from '../domain/draft';
import { giveBlockedReason } from '../domain/give';
import { useVoucherCopies } from '../hooks/useVoucherCopies';
import { GiveDialog } from './GiveDialog';
import { useTranslation } from 'react-i18next';
import { useUrlFilters } from '@/utils/useUrlFilters';

const column = createColumnHelper<VoucherCopyDto>();

/**
 * Every copy members hold of this voucher: who has it, how they got it, whether they used it and on
 * which order, and the ledger records of both steps. A copy that changes while it is on screen (live
 * updates) is tinted for a moment.
 */
export function VoucherCopies({ reward }: { reward: Reward }) {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const { slug, owner } = useOrganization();
  const [giving, setGiving] = useState(false);
  const blocked = giveBlockedReason(reward);
  const network = useLedgerNetwork();
  const evidence = useEvidenceLink();
  // In the URL next to the tab, so a reload or Back keeps them.
  const filters = useUrlFilters(['status', 'serial'] as const);
  const status = (COPY_STATUSES as string[]).includes(filters.values.status)
    ? (filters.values.status as CopyStatus)
    : null;
  const setStatus = (next: CopyStatus | null) => filters.set({ status: next ?? '' });
  const search = filters.values.serial;
  const setSearch = (next: string) => filters.set({ serial: next });
  const serial = useDeferredValue(search);
  const copies = useVoucherCopies(reward.id, { statuses: status ? [status] : [], serial });
  const rows = useMemo(() => copies.data?.pages.flatMap((page) => page.items) ?? [], [copies.data]);
  const { flashRow, isFlashing } = useRowFlash();
  const navigate = useNavigate();
  // A member opened from a copy comes back to this list.
  const cameFrom = useCameFrom(reward.title);
  const traceTo = useTraceLink();
  const trail = useTrailState();

  /** A copy's right-click menu: what its row's buttons and links do, and copying what it shows. */
  const copyActions = (copy: VoucherCopyDto): MenuAction[] => {
    const copyText = (label: string, text: string) => {
      void navigator.clipboard?.writeText(text);
      notify.success(t('rewards.voucherCopies.copiedLabel', { label }), text);
    };
    return [
      {
        id: 'evidence',
        group: 'inspect',
        label: t('rewards.voucherCopies.showTheEvidence'),
        icon: Receipt,
        onSelect: () =>
          evidence.open({
            kind: 'memberVoucher',
            memberId: copy.member.id,
            voucherOwnershipId: copy.id,
          }),
      },
      {
        id: 'trace',
        group: 'inspect',
        label: t('trace.traceButton.traceThis'),
        icon: Path,
        onSelect: () => void navigate(traceTo(copy.id), { state: trail }),
      },
      {
        id: 'member',
        group: 'member',
        label: t('rewards.voucherCopies.openTheMember'),
        icon: User,
        onSelect: () => void navigate(memberPath(slug, copy.member.id), { state: cameFrom }),
      },
      {
        id: 'serial',
        group: 'copy',
        label: t('rewards.voucherCopies.copyTheSerial'),
        icon: Copy,
        onSelect: () => copyText(t('rewards.voucherCopies.serial'), copy.serialCode),
      },
      ...(copy.orderReference
        ? [
            {
              id: 'order',
              group: 'copy',
              label: t('rewards.voucherCopies.copyTheOrderNumber'),
              icon: Copy,
              onSelect: () =>
                copyText(t('rewards.voucherCopies.orderNumber'), copy.orderReference!),
            },
          ]
        : []),
    ];
  };

  // After a refresh with the same filters, point at the copy that just changed.
  const shown = useRef<{ key: string; rows: VoucherCopyDto[] }>(undefined);
  const key = `${status ?? ''}|${serial}`;
  useEffect(() => {
    if (!copies.data || copies.isPlaceholderData) return;
    const before = shown.current?.key === key ? shown.current.rows : undefined;
    const [changed] = changedCopies(before, rows);
    shown.current = { key, rows };
    if (changed) flashRow(changed);
  }, [copies.data, copies.isPlaceholderData, rows, key, flashRow]);

  const counts = reward.copyCounts;
  const columns = useMemo(
    () => [
      column.accessor('serialCode', {
        header: t('rewards.voucherCopies.serial'),
        size: 170,
        cell: ({ getValue }) => <span className="font-mono text-xs break-all">{getValue()}</span>,
      }),
      column.accessor((copy) => copy.member.displayName ?? '', {
        id: 'member',
        header: t('rewards.voucherCopies.member'),
        size: 180,
        cell: ({ row }) => {
          const { member } = row.original;
          return (
            <Link
              to={memberPath(slug, member.id)}
              state={cameFrom}
              className="flex min-w-0 flex-col hover:underline"
            >
              <span className="truncate font-medium">
                {member.displayName ?? t('rewards.voucherCopies.unnamedMember')}
              </span>
            </Link>
          );
        },
      }),
      column.accessor('claimedAt', {
        header: t('rewards.voucherCopies.acquired'),
        size: 130,
        cell: ({ row }) => (
          <span className="flex min-w-0 flex-col">
            <span className="tabular-nums">{fmtDate(row.original.claimedAt)}</span>
            <span className="text-xs opacity-60">
              {issuedViaLabel(row.original.issuedVia)}
              {row.original.pointsPaid > 0 &&
                ` · ${t('rewards.voucherCopies.nPts', { n: fmtNumber(row.original.pointsPaid) })}`}
            </span>
            {/* Why the business gave it: kept by OctaP, never on the ledger. */}
            {row.original.reason && (
              <span className="truncate text-xs italic opacity-60" title={row.original.reason}>
                “{row.original.reason}”
              </span>
            )}
          </span>
        ),
      }),
      column.accessor('status', {
        header: t('rewards.voucherCopies.status'),
        size: 140,
        cell: ({ row }) => (
          <span className={cn('badge badge-soft badge-sm', STATUS_TONE[row.original.status])}>
            {copyStatusLabel(row.original.status, row.original.issuedVia)}
          </span>
        ),
      }),
      column.accessor((copy) => copy.expiresAt ?? '', {
        id: 'useBy',
        header: t('rewards.voucherCopies.useBy'),
        size: 110,
        cell: ({ getValue }) =>
          getValue() ? (
            <span className="tabular-nums">{fmtDate(getValue())}</span>
          ) : (
            <span className="opacity-50">{t('rewards.voucherCopies.noDate')}</span>
          ),
      }),
      column.accessor((copy) => copy.redeemedAt ?? '', {
        id: 'used',
        header: t('rewards.voucherCopies.used'),
        size: 140,
        cell: ({ row }) =>
          row.original.redeemedAt ? (
            <span className="flex flex-col">
              <span className="tabular-nums">{fmtDate(row.original.redeemedAt)}</span>
              {row.original.orderReference && (
                <span className="truncate font-mono text-xs opacity-60">
                  {row.original.orderReference}
                </span>
              )}
            </span>
          ) : (
            <span className="opacity-50">{t('rewards.voucherCopies.notYet')}</span>
          ),
      }),
      column.display({
        id: 'chain',
        header: t('rewards.voucherCopies.onChain'),
        size: 185,
        enableSorting: false,
        cell: ({ row }) => {
          const marks = chainMarks(row.original);
          return (
            // One line, so a used copy keeps the row as short as the others.
            <span className="flex gap-1">
              {marks.claimed === 'pending' ? (
                <span className="badge badge-ghost badge-sm gap-1 opacity-70">
                  <span className="loading loading-spinner size-2.5" aria-hidden />{' '}
                  {t('rewards.voucherCopies.verifying')}
                </span>
              ) : (
                marks.claimed && (
                  <ChainLink
                    href={explorerUrl(network, {
                      label: t('rewards.voucherCopies.claimed'),
                      kind: 'transaction',
                      id: marks.claimed,
                    })}
                    icon={Ticket}
                    label={t('rewards.voucherCopies.claimProof')}
                    title={t('rewards.voucherCopies.verifiedTheMemberReceivedThisVoucher')}
                  />
                )
              )}
              {marks.used && (
                <ChainLink
                  href={explorerUrl(network, {
                    label: t('rewards.voucherCopies.used'),
                    kind: 'transaction',
                    id: marks.used,
                  })}
                  icon={CheckCircle}
                  label={t('rewards.voucherCopies.useProof')}
                  title={t('rewards.voucherCopies.verifiedTheMemberUsedThisVoucher')}
                />
              )}
            </span>
          );
        },
      }),
      column.display({
        id: 'actions',
        size: 48,
        enableSorting: false,
        // The row's actions behind ⋯, the same as its right-click menu. On a mouse it shows on
        // hover or focus, and stays while its menu is open; on touch it's always there.
        cell: ({ row }) => (
          <MoreMenu
            actions={copyActions(row.original)}
            label={t('rewards.voucherCopies.actionsForSerial', {
              serialCode: row.original.serialCode,
            })}
            className="btn-xs pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:data-popup-open:opacity-100"
          />
        ),
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slug, network, t, evidence, navigate, traceTo, trail, cameFrom],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="radiogroup"
          aria-label={t('rewards.voucherCopies.status')}
          className="flex flex-wrap gap-1.5"
        >
          <FilterChip
            label={t('rewards.voucherCopies.all')}
            count={counts ? totalCopies(counts) : undefined}
            active={status === null}
            onClick={() => setStatus(null)}
          />
          {COPY_STATUSES.map((value) => (
            <FilterChip
              key={value}
              label={COPY_FILTER_LABELS[value]}
              count={countOf(counts, value)}
              active={status === value}
              onClick={() => setStatus(value)}
            />
          ))}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="input input-sm w-full sm:w-64">
            <MagnifyingGlass size={14} className="opacity-50" aria-hidden />
            <input
              type="search"
              placeholder={t('rewards.voucherCopies.serialStartsWith')}
              aria-label={t('rewards.voucherCopies.searchBySerial')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          {/* Core lets only the Owner give a voucher from the console. */}
          {owner && (
            <span title={blocked ?? undefined}>
              <Button
                className="btn-primary btn-sm"
                disabled={!!blocked}
                onClick={() => setGiving(true)}
              >
                <Gift size={16} className="mr-1.5" /> {t('rewards.voucherCopies.giveToAMember')}
              </Button>
            </span>
          )}
        </div>
      </div>
      {owner && blocked && <p className="-mt-1 text-right text-xs opacity-60">{blocked}</p>}
      {owner && <GiveDialog reward={reward} open={giving} onClose={() => setGiving(false)} />}

      {copies.error ? (
        <ErrorState error={copies.error} onRetry={() => void copies.refetch()} />
      ) : !copies.data ? (
        <Loader
          variant="loading2"
          size="lg"
          label={t('rewards.voucherCopies.loadingCopies')}
          block
          className="min-h-48"
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={
            status || serial
              ? t('rewards.voucherCopies.noCopiesMatch')
              : t('rewards.voucherCopies.noCopiesYet')
          }
          description={
            status || serial
              ? t('rewards.voucherCopies.changeTheStatusOrTheSerial')
              : t('rewards.voucherCopies.copiesAppearHereAsMembersClaim')
          }
        />
      ) : (
        <>
          <Table
            className={cn(copies.isPlaceholderData && 'opacity-60')}
            data={rows}
            columns={columns}
            highlightRow={(copy) => isFlashing(copy.id)}
            // Right-click a copy for what its row's buttons and links do.
            rowMenu={copyActions}
          />
          {copies.hasNextPage && (
            <Button
              className="btn-ghost btn-sm self-center"
              loading={copies.isFetchingNextPage}
              onClick={() => void copies.fetchNextPage()}
            >
              {t('rewards.voucherCopies.showMore')}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function FilterChip({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number | undefined;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn('btn btn-sm gap-1.5', active ? 'btn-primary btn-soft' : 'btn-ghost')}
    >
      {label}
      {count !== undefined && <span className="tabular-nums opacity-70">{fmtNumber(count)}</span>}
    </button>
  );
}

/**
 * A step of the copy proven on-chain, as a short badge that opens its transaction on the Sui
 * explorer (with an arrow to say so), or plain when there's no link. What it proves shows on hover.
 */
function ChainLink({
  href,
  icon: StepIcon,
  label,
  title,
}: {
  href: string | null;
  icon: Icon;
  label: string;
  title: string;
}) {
  const { t } = useTranslation();
  const className = 'badge badge-soft badge-secondary badge-sm gap-1 whitespace-nowrap';
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        render={
          href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className={cn(className, 'hover:brightness-95')}
            />
          ) : (
            <span tabIndex={0} className={className} />
          )
        }
      >
        <StepIcon size={12} weight="bold" aria-hidden /> {label}
        {href && <ArrowUpRight size={10} weight="bold" aria-hidden />}
        <span className="sr-only">: {title}</span>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} className="z-50">
          <Tooltip.Popup className="max-w-64 rounded-field bg-neutral px-3 py-2 text-xs text-neutral-content shadow-lg">
            {title}
            {href && (
              <span className="block opacity-70">{t('rewards.voucherCopies.opensInExplorer')}</span>
            )}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

import { useMemo, useState } from 'react';
import { EvidenceMarker, useEvidenceLink, voucherTermsState } from '@octap/shared/evidence';
import {
  ArrowUUpLeft,
  ClockCounterClockwise,
  FileArrowUp,
  Funnel,
  Plus,
  Rows,
  SquaresFour,
  Stack,
  Ticket,
} from 'phosphor-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '@octap/shared/authentication';
import { Button, createColumnHelper, notify, Table, useRowFlash } from '@octap/shared/components';
import { EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { useTellAssistant } from '@/app/assistant/hooks/usePageShowing';
import { useCampaigns } from '@/app/campaigns/hooks/useCampaigns';
import { useFocus } from '@/app/workspace/focus';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { refundPolicyPath } from '@/app/organization/utils';
import { ExportButton } from '@/app/exports/ExportControls';
import { cn } from '@/utils/cn';
import { fmtDate } from '@/utils/format';
import { batchTitle } from './domain/batches';
import { describePoints } from './domain/describe';
import { fromReward, type Reward } from './domain/draft';
import { KINDS } from './domain/kinds';
import { filterChips, matchesFilters } from './domain/filters';
import { rejectedFor, STAGES, stageOf } from './domain/stage';
import { useRewardFilters } from './hooks/useRewardFilters';
import { FilterBar } from './components/FilterBar';
import {
  useRevokedRewards,
  useRewardPermissions,
  useRewards,
  type RewardReport,
} from './hooks/useRewards';
import { useRewardIntents } from './hooks/useRewardIntents';
import { useBatches } from './hooks/useBatches';
import { usePeople } from './hooks/usePeople';
import { ImportDialog } from './components/ImportDialog';
import { RewardActions, RewardPrimaryAction } from './components/RewardActions';
import { RewardCard } from './components/RewardCard';
import { RejectedBanner } from './components/RejectionNotice';
import { RevokedVouchers } from './components/RevokedVouchers';
import { Loader } from '@/components/shared/Loader';
import { useLicenseFeature } from '@/app/billing/hooks/useLicense';
import { PlanLockedButton } from '@/app/billing/components/PlanLock';
import { fmtNumber } from '@/utils/format';
import { useTranslation } from 'react-i18next';

type View = 'cards' | 'table';
/** The catalog, or the vouchers the Owner revoked (`?tab=revoked`). */
type Tab = 'catalog' | 'revoked';
const viewKey = 'octap.business.rewardsView';
/** The view picked in this browser, if any. */
const savedView = (): View | null => {
  try {
    const saved = localStorage.getItem(viewKey);
    return saved === 'table' || saved === 'cards' ? saved : null;
  } catch {
    return null;
  }
};

const column = createColumnHelper<Reward>();

/**
 * The organization's reward catalog, as cards or as a table, narrowed by the filters in the URL.
 * The table only sorts; filtering lives in the filter bar. Opening a reward
 * shows it in a side panel: editable while it is a draft, read-only once it is published.
 */
export default function RewardsPage() {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const list = useRewards();
  const permissionsOf = useRewardPermissions();
  const people = usePeople();
  const { filters, setFilters, clear: clearFilters } = useRewardFilters();
  // Until someone picks a view, the Developer focus gets the table and the Business focus cards.
  const focus = useFocus();
  const { owner, slug } = useOrganization();
  const [picked, setView] = useState<View | null>(savedView);
  const view: View = picked ?? (focus === 'developer' ? 'table' : 'cards');
  // Archived campaigns too, so a voucher in one is still named.
  const campaigns = useCampaigns(true);
  const campaignName = (id: string) => campaigns.data?.find((item) => item.id === id)?.name;
  const { flashRow, isFlashing } = useRowFlash();
  // The tint shows the result. If the filters hide that reward, a toast says it instead.
  const report: RewardReport = (saved, message) => {
    flashRow(saved.id);
    if (!matchesFilters(saved, filters)) notify.success(message, saved.title);
  };
  const [importing, setImporting] = useState(false);
  const batchesIncluded = useLicenseFeature('voucher.batches');
  const navigate = useNavigate();
  // Open imports with drafts left, for the banner that leads back to them.
  const batches = useBatches();
  const waitingBatches = batches.data?.filter((batch) => (batch.statusCounts.DRAFT ?? 0) > 0) ?? [];
  const waitingDrafts = waitingBatches.reduce((n, batch) => n + (batch.statusCounts.DRAFT ?? 0), 0);

  const chooseView = (next: View) => {
    setView(next);
    try {
      localStorage.setItem(viewKey, next);
    } catch {
      /* Remembered for this visit only. */
    }
  };

  // `?open=<id>` (older links: dashboards, notifications) opens that reward once the list is in:
  // a draft in the panel, anything else on its own page. Closing the panel drops the parameter.
  const [params, setParams] = useSearchParams();
  const openId = params.get('open');
  const tab: Tab = params.get('tab') === 'revoked' ? 'revoked' : 'catalog';
  const revoked = useRevokedRewards();
  const chooseTab = (next: Tab) =>
    setParams(
      (current) => {
        if (next === 'revoked') current.set('tab', next);
        else current.delete('tab');
        return current;
      },
      { replace: true },
    );
  const { onIntent, openPanel, busyWith, dialogs } = useRewardIntents({
    report,
    // A voucher that can no longer be edited has its own page: its copies, figures and history.
    onView: (reward) => navigate(reward.id),
    onPanelClose: () => {
      if (openId)
        setParams(
          (current) => {
            current.delete('open');
            return current;
          },
          { replace: true },
        );
    },
  });
  const openReward = (reward: Reward) =>
    onIntent(permissionsOf(reward).edit ? 'edit' : 'view', reward);

  const { identity } = useAuth();
  const rejected = list.data ? rejectedFor(list.data, identity?.user.id) : [];

  const [openedId, setOpenedId] = useState<string | null>(null);
  if (openId && openId !== openedId && list.data) {
    setOpenedId(openId);
    const reward = list.data.find((item) => item.id === openId);
    if (reward && permissionsOf(reward).edit) onIntent('edit', reward);
    else if (reward) void navigate(reward.id, { replace: true });
  }

  const rewards = list.data?.filter((reward) => matchesFilters(reward, filters));
  const chips = filterChips(filters, campaignName);
  const filtered = chips.length > 0;
  useTellAssistant(chips.map(({ label }) => label).join(', ') || null);

  const { open: openEvidence } = useEvidenceLink();
  const columns = useMemo(
    () => [
      column.accessor('title', {
        header: t('rewards.rewards.voucher'),
        size: 300,
        cell: ({ row }) => {
          const reward = row.original;
          const { icon: KindIcon } = KINDS[fromReward(reward).kind];
          return (
            <span className="flex items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary">
                <KindIcon size={16} />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{reward.title}</span>
                <span className="block truncate font-mono text-xs opacity-55">{reward.code}</span>
              </span>
            </span>
          );
        },
      }),
      column.accessor((reward) => KINDS[fromReward(reward).kind].label, {
        id: 'type',
        header: t('rewards.rewards.type'),
        size: 140,
      }),
      column.accessor((reward) => STAGES[stageOf(reward)].label, {
        id: 'stage',
        header: t('rewards.rewards.stage'),
        size: 160,
        cell: ({ row }) => {
          const stage = stageOf(row.original);
          // Whether its terms are frozen on the ledger, once it has gone (or tried to go) live.
          const terms = voucherTermsState(row.original.publishStatus);
          // While it waits, who sent it, so the Owner knows whose request it is.
          const submitter =
            stage === 'pending_approval' ? people.actor(row.original.approval?.submittedBy) : null;
          return (
            <span className="flex min-w-0 flex-col items-start gap-0.5">
              <span
                className={cn(
                  'flex items-center gap-2 text-sm font-medium whitespace-nowrap',
                  STAGES[stage].text,
                )}
              >
                {stage === 'publishing' ? (
                  // Still working, so the dot turns into a spinner.
                  <span className="loading loading-spinner size-2.5" aria-hidden />
                ) : (
                  <span
                    aria-hidden
                    className={cn('size-2 shrink-0 rounded-full', STAGES[stage].dot)}
                  />
                )}
                {STAGES[stage].label}
                {terms && (
                  <EvidenceMarker
                    state={terms}
                    compact
                    onOpen={() => openEvidence({ kind: 'voucher', voucherId: row.original.id })}
                  />
                )}
              </span>
              {submitter && (
                <span
                  className="max-w-full truncate text-xs opacity-60"
                  title={submitter.detail ?? submitter.name}
                >
                  {t('rewards.rewards.byName', {
                    name: submitter.name,
                  })}
                </span>
              )}
            </span>
          );
        },
      }),
      column.accessor('pointsCost', {
        header: t('rewards.rewards.points'),
        size: 110,
        cell: ({ getValue }) => <span className="tabular-nums">{describePoints(getValue())}</span>,
      }),
      column.accessor('claimedCount', {
        header: t('rewards.rewards.claimed'),
        size: 120,
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.claimedCount}
            <span className="opacity-50">
              {row.original.totalSupply == null
                ? t('rewards.rewards.ofUnlimited')
                : t('rewards.rewards.ofTotal', { total: fmtNumber(row.original.totalSupply) })}
            </span>
          </span>
        ),
      }),
      column.accessor((reward) => reward.expiresAt ?? '', {
        id: 'closes',
        header: t('rewards.rewards.claimsClose'),
        size: 140,
        cell: ({ getValue }) =>
          getValue() ? (
            fmtDate(getValue())
          ) : (
            <span className="opacity-50">{t('rewards.rewards.noDate')}</span>
          ),
      }),
      column.display({
        id: 'actions',
        size: 200,
        enableSorting: false,
        cell: ({ row }) => {
          const reward = row.original;
          const permissions = permissionsOf(reward);
          return (
            <span className="flex items-center justify-end gap-1">
              <RewardPrimaryAction
                reward={reward}
                permissions={permissions}
                busy={busyWith === reward.id}
                onIntent={onIntent}
              />
              <RewardActions reward={reward} permissions={permissions} onIntent={onIntent} />
            </span>
          );
        },
      }),
    ],
    // The handlers read the latest state on every render; the column shape never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busyWith, permissionsOf, people, openEvidence, t],
  );

  const catalog = (
    <>
      <RejectedBanner rewards={rejected} onOpen={openReward} />

      {waitingBatches.length > 0 && (
        <div role="status" className="alert alert-info alert-soft mb-4 text-sm">
          <Stack size={18} aria-hidden />
          <span>
            {waitingBatches.length === 1
              ? t('rewards.rewards.batchHasDraftsWaiting', {
                  value: batchTitle(waitingBatches[0]),
                  count: waitingDrafts,
                })
              : t('rewards.rewards.lengthImportsHaveWaitingdraftsDraftsWait', {
                  length: waitingBatches.length,
                  waitingDrafts: waitingDrafts,
                })}
          </span>
          <Link
            className="btn btn-ghost btn-xs"
            to={waitingBatches.length === 1 ? `imports/${waitingBatches[0].id}` : 'imports'}
          >
            {t('rewards.rewards.open')}
          </Link>
        </div>
      )}

      <FilterBar
        rewards={list.data ?? []}
        filters={filters}
        onChange={setFilters}
        onClear={clearFilters}
        campaignName={campaignName}
        end={
          <div role="radiogroup" aria-label={t('rewards.rewards.display')} className="join">
            {(
              [
                ['cards', t('rewards.rewards.cards'), SquaresFour],
                ['table', t('rewards.rewards.table'), Rows],
              ] as const
            ).map(([value, label, ViewIcon]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={view === value}
                title={label}
                onClick={() => chooseView(value)}
                className={cn('btn btn-sm join-item', view === value ? 'btn-active' : 'btn-ghost')}
              >
                <ViewIcon size={16} />
                <span className="sr-only">{label}</span>
              </button>
            ))}
          </div>
        }
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : !rewards ? (
        <Loader
          variant="loading2"
          size="lg"
          label={t('rewards.rewards.loadingVouchers')}
          block
          className="min-h-64"
        />
      ) : rewards.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={Funnel}
            title={t('rewards.rewards.noVouchersMatchTheseFilters')}
            description={t('rewards.rewards.noneOfYourValueVouchersMatch', {
              value: list.data?.length ?? 0,
            })}
            action={
              <Button className="btn-sm" onClick={clearFilters}>
                {t('rewards.rewards.clearFilters')}
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Ticket}
            title={t('rewards.rewards.noVouchersYet')}
            description={t('rewards.rewards.createAVoucherOrImportSeveral')}
          />
        )
      ) : view === 'cards' ? (
        <ul className="animate-reveal grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rewards.map((reward) => (
            <li key={reward.id}>
              <RewardCard
                reward={reward}
                permissions={permissionsOf(reward)}
                busy={busyWith === reward.id}
                highlighted={isFlashing(reward.id)}
                onIntent={onIntent}
              />
            </li>
          ))}
        </ul>
      ) : (
        <Table
          className="animate-reveal"
          data={rewards}
          columns={columns}
          highlightRow={(reward) => isFlashing(reward.id)}
          rowProps={(reward) => ({
            tabIndex: 0,
            className: 'cursor-pointer hover:bg-primary/5',
            onClick: () => openReward(reward),
            onKeyDown: (event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openReward(reward);
              }
            },
          })}
        />
      )}
    </>
  );

  return (
    <>
      <PageHeader
        title={t('rewards.rewards.vouchers')}
        description={t('rewards.rewards.offersYourMembersGetInExchange')}
        actions={
          <>
            {/* Core lets only the Owner read or change the refund policy. */}
            {owner && (
              <Link to={refundPolicyPath(slug)} className="btn btn-ghost btn-sm">
                <ArrowUUpLeft size={16} className="mr-1.5" /> {t('rewards.rewards.refundPolicy')}
              </Link>
            )}
            <Link to="imports" className="btn btn-ghost btn-sm">
              <ClockCounterClockwise size={16} className="mr-1.5" />{' '}
              {t('rewards.rewards.importHistory')}
            </Link>
            <ExportButton dataset="vouchers" label={t('rewards.rewards.exportClaims')} />
            {batchesIncluded ? (
              <Button className="btn-ghost btn-sm" onClick={() => setImporting(true)}>
                <FileArrowUp size={16} className="mr-1.5" /> {t('rewards.rewards.importCsv')}
              </Button>
            ) : (
              <PlanLockedButton feature="voucher.batches" className="btn-ghost btn-sm">
                {t('rewards.rewards.importCsv')}
              </PlanLockedButton>
            )}
            <Button className="btn-primary btn-sm" onClick={() => openPanel({ type: 'create' })}>
              <Plus size={16} className="mr-1.5" /> {t('rewards.rewards.newVoucher')}
            </Button>
          </>
        }
      />

      <div
        role="tablist"
        aria-label={t('rewards.rewards.vouchers')}
        className="tabs tabs-border mb-4"
      >
        {(
          [
            ['catalog', t('rewards.rewards.catalogTab')],
            ['revoked', t('rewards.rewards.revokedTab')],
          ] as const
        ).map(([name, label]) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`rewards-tab-${name}`}
            aria-selected={tab === name}
            aria-controls="rewards-panel"
            className={cn('tab gap-1.5', tab === name && 'tab-active')}
            onClick={() => chooseTab(name)}
          >
            {label}
            {name === 'revoked' && !!revoked.data?.length && (
              <span className="badge badge-ghost badge-sm tabular-nums">
                {fmtNumber(revoked.data.length)}
              </span>
            )}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="rewards-panel" aria-labelledby={`rewards-tab-${tab}`}>
        {tab === 'revoked' ? <RevokedVouchers /> : catalog}
      </div>

      {dialogs}
      <ImportDialog
        open={importing}
        onClose={() => setImporting(false)}
        onOpenBatch={(id) => navigate(`imports/${id}`)}
      />
    </>
  );
}

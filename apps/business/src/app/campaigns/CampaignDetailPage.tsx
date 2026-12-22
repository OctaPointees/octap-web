import { MetadataList } from '@/app/metadata/MetadataEditor';
import { rowsFrom } from '@/app/metadata/metadata';
import { useState } from 'react';
import {
  ArrowLeft,
  Code,
  FileArrowUp,
  ListPlus,
  Pause,
  PencilSimple,
  Play,
  Plus,
} from 'phosphor-react';
import { Link, useNavigate, useParams } from 'react-router';
import type { VoucherBatchActionResult, VoucherSeen } from '@octap/internal-sdk';
import { Button, ConfirmDialog, notify } from '@octap/shared/components';
import { useTellAssistant } from '@/app/assistant/hooks/usePageShowing';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { useClosingDate } from '@/app/organization/hooks/useClosingDate';
import { campaignVouchersPath, organizationPath, transactionsPath } from '@/app/organization/utils';
import { HistoryLink } from '@/app/audit/components/HistoryLink';
import { RewardPanel, type RewardPanelMode } from '@/app/rewards/components/RewardPanel';
import { ImportDialog } from '@/app/rewards/components/ImportDialog';
import { batchActions, describeOutcome, seenOf } from '@/app/rewards/domain/batches';
import { describePoints } from '@/app/rewards/domain/describe';
import { STAGES, stageOf } from '@/app/rewards/domain/stage';
import { useRewardPermissions } from '@/app/rewards/hooks/useRewards';
import { useNow } from '@/app/status/hooks/useSystemStatus';
import { CopyButton } from '@/components/shared/Controls';
import { EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import { AddVouchersDialog, CampaignBadge, CampaignDialog } from './components/CampaignParts';
import {
  boostedEarnsLink,
  campaignMessage,
  campaignView,
  describeBoost,
  editableFields,
  describeWindow,
  takesVouchers,
  STARTS_CAMPAIGN,
  TRANSITIONS,
  transitionsFor,
  TRANSITION_NOTES,
  type Campaign,
  type CampaignTransition,
} from './domain/campaigns';
import {
  useCampaign,
  useCampaignFigures,
  useCampaignTransition,
  useCampaignVoucherAction,
  useCampaignVoucherLinks,
  type CampaignVoucherAction,
} from './hooks/useCampaigns';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';
import { useBackToCameFrom } from '@/app/workspace/cameFrom';
import { useBackToList } from '@/utils/listReturn';

/**
 * What the campaign did, as the Campaigns list counts it: the earns it boosted and their
 * points, which open those earns on Transactions, and its vouchers claimed and used, listed below.
 */
function CampaignResults({
  campaign,
}: {
  campaign: Pick<Campaign, 'id' | 'startsAt' | 'multiplierBps'>;
}) {
  const { slug } = useOrganization();
  const figures = useCampaignFigures();
  const row = figures.data?.items.find((item) => item.campaignId === campaign.id);
  if (figures.error)
    return (
      <div className="mb-4">
        <ErrorState error={figures.error} onRetry={() => void figures.refetch()} />
      </div>
    );
  if (!figures.data)
    return (
      <Loader
        variant="loading2"
        label={t('campaigns.campaignDetailPage.loadingResults')}
        block
        className="mb-4 min-h-24 rounded-box border border-base-300 bg-base-100"
      />
    );
  // Not counted yet: nothing it did has been confirmed.
  if (!row) return null;
  const partial = Date.parse(campaign.startsAt) < Date.parse(figures.data.from);
  const earns = transactionsPath(
    slug,
    boostedEarnsLink(campaign, figures.data.from, figures.data.to),
  );
  const figure = (label: string, value: number, to?: string) => (
    <div>
      <p className="text-sm opacity-60">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums">
        {to ? (
          <Link
            to={to}
            className="underline decoration-dotted underline-offset-4 hover:decoration-solid"
          >
            {fmtNumber(value)}
          </Link>
        ) : (
          fmtNumber(value)
        )}
      </p>
    </div>
  );
  return (
    <section
      aria-label={t('campaigns.campaignDetailPage.results')}
      className="mb-4 grid gap-4 rounded-box border border-base-300 bg-base-100 p-5 sm:grid-cols-4"
    >
      {campaign.multiplierBps !== null && (
        <>
          {figure(t('campaigns.campaignDetailPage.boostedEarns'), row.boostedEarns, earns)}
          {figure(t('campaigns.campaignDetailPage.pointsFromThem'), row.boostedPoints, earns)}
        </>
      )}
      {figure(t('campaigns.campaignDetailPage.vouchersClaimed'), row.vouchersClaimed)}
      {figure(t('campaigns.campaignDetailPage.vouchersUsed'), row.vouchersRedeemed)}
      <p className="text-xs opacity-60 sm:col-span-4">
        {partial
          ? t('campaigns.campaignDetailPage.confirmedActivityLast12Months')
          : t('campaigns.campaignDetailPage.confirmedActivitySinceStart')}{' '}
        {campaign.multiplierBps !== null &&
          t('campaigns.campaignDetailPage.boostedEarnsOpenOnTransactions')}
      </p>
    </section>
  );
}

/**
 * One campaign: its window and boost, the Owner's transitions, its vouchers with the batch actions
 * for all of them at once, and its ID for the merchant's developers.
 */
export default function CampaignDetailPage() {
  const { campaignId = '' } = useParams();
  const navigate = useNavigate();
  // Back to the page a link was followed from (the audit history, evidence), else to the list.
  const backTo = useBackToCameFrom({
    to: useBackToList(),
    label: t('campaigns.campaignDetailPage.campaigns'),
  });
  const { owner, organization, slug } = useOrganization();
  const closesAt = useClosingDate();
  const now = useNow(30_000);
  const permissionsOf = useRewardPermissions();
  const detail = useCampaign(campaignId);
  // The id only: a name is text someone wrote, and this goes in as the user's own words.
  useTellAssistant(
    detail.data
      ? t('campaigns.campaignDetailPage.campaignWithIdId', {
          id: detail.data.id,
        })
      : null,
    detail.data?.name,
  );
  const transition = useCampaignTransition(campaignId);
  const run = useCampaignVoucherAction(campaignId);
  const [confirming, setConfirming] = useState<CampaignTransition | null>(null);
  const [bulk, setBulk] = useState<CampaignVoucherAction | null>(null);
  // The vouchers as shown when the Owner opened Activate all, so an edit meanwhile is left out.
  const [seen, setSeen] = useState<VoucherSeen[]>();
  const [outcomes, setOutcomes] = useState<Record<string, VoucherBatchActionResult>>({});
  const [panel, setPanel] = useState<RewardPanelMode | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; code: string } | null>(null);
  const links = useCampaignVoucherLinks(campaignId);

  const submits = !owner && organization.voucherApprovalRequired;

  const act = (action: CampaignVoucherAction) =>
    run.mutate(action === 'activate' ? { action, seen } : { action }, {
      onSuccess: (response) => {
        setOutcomes(Object.fromEntries(response.vouchers.map((v) => [v.voucherId, v])));
        setBulk(null);
        const done = response.vouchers.filter(
          (v) => v.outcome !== 'skipped' && v.outcome !== 'failed',
        ).length;
        const failed = response.vouchers.filter((v) => v.outcome === 'failed').length;
        const outcome = action === 'activate' ? (submits ? 'submitted' : 'publishing') : action;
        const text = t(`rewards.batchDetail.done.${outcome}`, { count: done, n: fmtNumber(done) });
        if (failed)
          notify.error(
            new Error(
              t('campaigns.campaignDetailPage.failedNotDoneSeeTheList', {
                failed: countOf(failed, 'voucher'),
              }),
            ),
            text,
          );
        else notify.success(text);
      },
      onError: (error) => {
        setBulk(null);
        notify.error(
          new Error(campaignMessage(error)),
          t('campaigns.campaignDetailPage.couldNotUpdateTheVouchers'),
        );
      },
    });

  const back = (
    <Link
      to={backTo.to}
      state={backTo.state}
      relative="path"
      className="link mt-6 inline-flex items-center gap-1 text-sm"
    >
      <ArrowLeft /> {backTo.label}
    </Link>
  );
  if (detail.error)
    return (
      <>
        {back}
        <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
      </>
    );
  if (!detail.data)
    return (
      <>
        {back}
        <Loader
          variant="loading2"
          size="lg"
          label={t('campaigns.campaignDetailPage.loadingTheCampaign')}
          block
          className="min-h-64"
        />
      </>
    );

  const campaign = detail.data;
  const view = campaignView(campaign, now);
  const open = takesVouchers(campaign, now);
  const transitions = owner ? transitionsFor(campaign, now) : [];
  // Nothing starts while the organization is closing (#19): the button stays, turned off, with why.
  const closingHint = closesAt
    ? t('campaigns.campaignsPage.closingNoCampaigns', { date: fmtDateTime(closesAt) })
    : undefined;
  const counts = batchActions(campaign.vouchers);
  const toActivate = counts.drafts + (owner ? counts.waiting : 0);
  const busy = run.isPending || transition.isPending || links.isPending;
  const canEdit = editableFields(campaign, owner, now).length > 0;

  return (
    <>
      {back}
      <PageHeader
        title={campaign.name}
        description={campaign.description ?? describeWindow(campaign)}
        actions={
          <>
            <HistoryLink targetType="campaign" targetId={campaign.id} />
            {canEdit && (
              <Button
                className="btn-outline btn-sm"
                disabled={busy}
                onClick={() => setEditing(true)}
              >
                <PencilSimple size={16} className="mr-1.5" />{' '}
                {t('campaigns.campaignDetailPage.edit')}
              </Button>
            )}
            {transitions.map((name) => (
              <Button
                key={name}
                className={cn(
                  'btn-sm',
                  name === 'activate'
                    ? 'btn-primary'
                    : name === 'archive' || name === 'end'
                      ? 'btn-ghost'
                      : 'btn-outline',
                )}
                disabled={busy || (!!closesAt && STARTS_CAMPAIGN.includes(name))}
                title={STARTS_CAMPAIGN.includes(name) ? closingHint : undefined}
                onClick={() => setConfirming(name)}
              >
                {TRANSITIONS[name].label}
              </Button>
            ))}
          </>
        }
      />

      <section className="mb-4 grid gap-4 rounded-box border border-base-300 bg-base-100 p-5 sm:grid-cols-3">
        <div>
          <p className="text-sm opacity-60">{t('campaigns.campaignDetailPage.status')}</p>
          <CampaignBadge campaign={campaign} className="mt-1" />
          {campaign.approvedAt && (
            <p className="mt-1 text-xs opacity-60">
              {t('campaigns.campaignDetailPage.approvedApprovedat', {
                approvedAt: fmtDateTime(campaign.approvedAt),
              })}
            </p>
          )}
        </div>
        <div>
          <p className="text-sm opacity-60">{t('campaigns.campaignDetailPage.window')}</p>
          <p className="mt-1 font-medium">{describeWindow(campaign)}</p>
          <p className="text-xs opacity-60">
            {t('campaigns.campaignDetailPage.startsatToEndsat', {
              startsAt: fmtDateTime(campaign.startsAt),
              endsAt: fmtDateTime(campaign.endsAt),
            })}
          </p>
        </div>
        <div>
          <p className="text-sm opacity-60">{t('campaigns.campaignDetailPage.earnBoost')}</p>
          <p className="mt-1 font-medium">{describeBoost(campaign)}</p>
          {campaign.multiplierBps !== null && (
            <p className="text-xs opacity-60">
              {campaign.earnBoostLive
                ? t('campaigns.campaignDetailPage.applyingNow')
                : t('campaigns.campaignDetailPage.notApplyingRightNow')}{' '}
              {t('campaigns.campaignDetailPage.limitedByYourPointsBudget')}
            </p>
          )}
          {campaign.multiplierBps !== null && (
            <p className="mt-1 text-xs opacity-80">
              {campaign.autoApply
                ? t('campaigns.campaignDetailPage.appliesToEveryEarn')
                : t('campaigns.campaignDetailPage.appliesWhenNamed')}
            </p>
          )}
        </div>
      </section>

      {view !== 'DRAFT' && view !== 'EXPIRED' && <CampaignResults campaign={campaign} />}

      {view === 'DRAFT' && !owner && (
        <p role="note" className="alert alert-soft mb-4 text-sm">
          {t('campaigns.campaignDetailPage.onlyYourOwnerCanActivateIt')}
        </p>
      )}

      {view === 'EXPIRED' && (
        <p role="note" className="alert alert-soft mb-4 text-sm">
          {t('campaigns.campaignDetailPage.itsWindowPassedWhileItWas')}
          {owner ? '' : ` ${t('campaigns.campaignDetailPage.askYourOwnerToArchiveIt')}`}
        </p>
      )}
      {!open && view !== 'EXPIRED' && (
        <p role="note" className="alert alert-soft mb-4 text-sm">
          {t('campaigns.campaignDetailPage.thisCampaignHasClosedItTakes')}
        </p>
      )}

      <section className="mb-4 flex flex-col gap-2 rounded-box border border-base-300 bg-base-100 p-4 text-sm">
        <h2 className="flex items-center gap-2 font-semibold">
          <Code size={18} aria-hidden /> {t('campaigns.campaignDetailPage.developers')}
        </h2>
        <p className="opacity-70">
          {t('campaigns.campaignDetailPage.theEarnBoostOnlyAppliesWhen')}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-field bg-base-200 px-2 py-1 font-mono text-xs break-all">
            {campaign.id}
          </code>
          <CopyButton value={campaign.id} label={t('campaigns.campaignDetailPage.copyId')} />
        </div>
        <MetadataList rows={rowsFrom(campaign.metadata)} />
      </section>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="font-semibold">
            {t('campaigns.campaignDetailPage.vouchers')}{' '}
            <span className="font-normal opacity-60">({campaign.vouchers.length})</span>
          </h2>
          {campaign.vouchers.length > 0 && (
            <Link
              to={campaignVouchersPath(slug, campaign.id)}
              className="link link-primary text-sm"
            >
              {t('campaigns.campaignDetailPage.openInVouchers')}
            </Link>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {open && (
            <>
              <Button className="btn-ghost btn-sm" disabled={busy} onClick={() => setAdding(true)}>
                <ListPlus size={16} className="mr-1.5" />{' '}
                {t('campaigns.campaignDetailPage.addExisting')}
              </Button>
              <Button
                className="btn-ghost btn-sm"
                disabled={busy}
                onClick={() => setImporting(true)}
              >
                <FileArrowUp size={16} className="mr-1.5" />{' '}
                {t('campaigns.campaignDetailPage.importCsv')}
              </Button>
              <Button
                className="btn-outline btn-sm"
                disabled={busy}
                onClick={() => {
                  setPanel({ type: 'create', campaignId: campaign.id });
                  setPanelOpen(true);
                }}
              >
                <Plus size={16} className="mr-1.5" /> {t('campaigns.campaignDetailPage.newVoucher')}
              </Button>
            </>
          )}
          {counts.drafts + counts.waiting + counts.live > 0 && (
            <Button className="btn-ghost btn-sm" disabled={busy} onClick={() => setBulk('archive')}>
              {t('campaigns.campaignDetailPage.archiveAll')}
            </Button>
          )}
          {owner && counts.resumable > 0 && (
            <Button
              className="btn-outline btn-sm"
              disabled={busy}
              onClick={() => setBulk('resume')}
            >
              <Play size={16} className="mr-1.5" />{' '}
              {t('campaigns.campaignDetailPage.resumeAllResumable', {
                resumable: counts.resumable,
              })}
            </Button>
          )}
          {owner && counts.pausable > 0 && (
            <Button className="btn-outline btn-sm" disabled={busy} onClick={() => setBulk('pause')}>
              <Pause size={16} className="mr-1.5" />{' '}
              {t('campaigns.campaignDetailPage.pauseAllPausable', {
                pausable: counts.pausable,
              })}
            </Button>
          )}
          {open && (submits ? counts.drafts : toActivate) > 0 && (
            <Button
              className="btn-primary btn-sm"
              disabled={busy}
              onClick={() => {
                setSeen(seenOf(campaign.vouchers));
                setBulk('activate');
              }}
            >
              {submits
                ? t('campaigns.campaignDetailPage.submitForApprovalDrafts', {
                    drafts: counts.drafts,
                  })
                : t('campaigns.campaignDetailPage.activateAllToactivate', {
                    toActivate: toActivate,
                  })}
            </Button>
          )}
        </div>
      </div>

      {campaign.vouchers.length === 0 ? (
        <EmptyState
          title={t('campaigns.campaignDetailPage.noVouchersInThisCampaign')}
          description={
            open
              ? t('campaigns.campaignDetailPage.addVouchersHereAVoucherJoins')
              : t('campaigns.campaignDetailPage.itHasClosedSoItTakes')
          }
        />
      ) : (
        <ul className="animate-reveal flex flex-col divide-y divide-base-300 rounded-box border border-base-300 bg-base-100">
          {campaign.vouchers.map((voucher) => {
            const stage = stageOf(voucher);
            const last = outcomes[voucher.id];
            const editable = permissionsOf(voucher).edit;
            return (
              <li
                key={voucher.id}
                aria-label={voucher.title}
                className="flex flex-col gap-1 px-4 py-3 text-sm"
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="w-28 shrink-0 truncate font-mono text-xs">{voucher.code}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{voucher.title}</span>
                  <span className="w-24 text-right tabular-nums">
                    {describePoints(voucher.pointsCost)}
                  </span>
                  <span className={cn('badge badge-soft badge-sm', STAGES[stage].tone)}>
                    {stage === 'publishing' && (
                      <span className="loading loading-spinner loading-xs" />
                    )}
                    {STAGES[stage].label}
                  </span>
                  <Button
                    className="btn-ghost btn-xs"
                    onClick={() => {
                      setPanel({ type: editable ? 'edit' : 'view', reward: voucher });
                      setPanelOpen(true);
                    }}
                  >
                    {editable
                      ? t('campaigns.campaignDetailPage.edit')
                      : t('campaigns.campaignDetailPage.view')}
                  </Button>
                  {/* A closed campaign keeps its vouchers, so none can go live again (Core refuses too). */}
                  {open && (
                    <Button
                      className="btn-ghost btn-xs"
                      disabled={busy}
                      aria-label={t('campaigns.campaignDetailPage.removeCode', {
                        code: voucher.code,
                      })}
                      onClick={() => setRemoving({ id: voucher.id, code: voucher.code })}
                    >
                      {t('campaigns.campaignDetailPage.remove')}
                    </Button>
                  )}
                </div>
                {last && last.outcome !== 'skipped' && (
                  <p
                    className={cn(
                      'text-xs',
                      last.outcome === 'failed' ? 'text-error' : 'opacity-70',
                    )}
                  >
                    {describeOutcome(last.outcome, last.reason)}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <CampaignDialog
        key={campaign.updatedAt}
        campaign={campaign}
        open={editing}
        onClose={() => setEditing(false)}
      />
      <AddVouchersDialog campaign={campaign} open={adding} onClose={() => setAdding(false)} />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(next) => !next && setRemoving(null)}
        title={t('campaigns.campaignDetailPage.removeTitle', { code: removing?.code ?? '' })}
        description={t('campaigns.campaignDetailPage.removeNote')}
        confirmLabel={t('campaigns.campaignDetailPage.remove')}
        loading={links.isPending}
        onConfirm={() =>
          removing &&
          links.mutate(
            { action: 'remove', voucherIds: [removing.id] },
            { onSettled: () => setRemoving(null) },
          )
        }
      />
      <RewardPanel
        open={panelOpen}
        mode={panel}
        onSaved={() => void detail.refetch()}
        onClose={() => setPanelOpen(false)}
      />
      <ImportDialog
        open={importing}
        campaignId={campaign.id}
        onClose={() => setImporting(false)}
        onOpenBatch={(id) => navigate(`${organizationPath(slug, 'vouchers')}/imports/${id}`)}
      />

      {confirming && (
        <ConfirmDialog
          open
          onOpenChange={(next) => !next && setConfirming(null)}
          title={`${TRANSITIONS[confirming].label} “${campaign.name}”?`}
          description={TRANSITION_NOTES[confirming]}
          confirmLabel={TRANSITIONS[confirming].label}
          tone={confirming === 'archive' || confirming === 'end' ? 'error' : undefined}
          loading={transition.isPending}
          onConfirm={() => transition.mutate(confirming, { onSettled: () => setConfirming(null) })}
        />
      )}
      <ConfirmDialog
        open={bulk === 'activate'}
        onOpenChange={(next) => !next && setBulk(null)}
        title={
          submits
            ? t('rewards.batchDetail.submitCount', {
                count: counts.drafts,
                n: fmtNumber(counts.drafts),
              })
            : t('rewards.batchDetail.activateCount', {
                count: toActivate,
                n: fmtNumber(toActivate),
              })
        }
        description={
          submits
            ? t('campaigns.campaignDetailPage.anOwnerChecksThemBeforeThey')
            : t('campaigns.campaignDetailPage.everythingUnderLockedCanNeverChange')
        }
        confirmLabel={
          submits
            ? t('campaigns.campaignDetailPage.submit')
            : t('campaigns.campaignDetailPage.activateToactivate', {
                toActivate: fmtNumber(toActivate),
              })
        }
        loading={run.isPending}
        onConfirm={() => act('activate')}
      />
      <ConfirmDialog
        open={bulk === 'archive'}
        onOpenChange={(next) => !next && setBulk(null)}
        title={t('campaigns.campaignDetailPage.archiveAllItsVouchers')}
        description={t('campaigns.campaignDetailPage.draftsAreFrozenAndVouchersWaiting')}
        confirmLabel={t('campaigns.campaignDetailPage.archiveAll')}
        tone="error"
        loading={run.isPending}
        onConfirm={() => act('archive')}
      />
      <ConfirmDialog
        open={bulk === 'pause'}
        onOpenChange={(next) => !next && setBulk(null)}
        title={t('rewards.batchDetail.pauseCount', {
          count: counts.pausable,
          n: fmtNumber(counts.pausable),
        })}
        description={t('campaigns.campaignDetailPage.membersCantClaimThemUntilYou')}
        confirmLabel={t('campaigns.campaignDetailPage.pause')}
        tone="warning"
        loading={run.isPending}
        onConfirm={() => act('pause')}
      />
      <ConfirmDialog
        open={bulk === 'resume'}
        onOpenChange={(next) => !next && setBulk(null)}
        title={t('rewards.batchDetail.resumeCount', {
          count: counts.resumable,
          n: fmtNumber(counts.resumable),
        })}
        description={t('campaigns.campaignDetailPage.membersCanClaimThemAgain')}
        confirmLabel={t('campaigns.campaignDetailPage.resume')}
        loading={run.isPending}
        onConfirm={() => act('resume')}
      />
    </>
  );
}

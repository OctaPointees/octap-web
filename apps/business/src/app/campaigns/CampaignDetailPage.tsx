import { useState } from 'react';
import { ArrowLeft, Code, FileArrowUp, Pause, Play, Plus } from 'phosphor-react';
import { Link, useNavigate, useParams } from 'react-router';
import type { VoucherBatchActionResult, VoucherSeen } from '@octap/internal-sdk';
import { Button, ConfirmDialog, notify } from '@octap/shared/components';
import { useTellAssistant } from '@/app/assistant/hooks/usePageShowing';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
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
import { CampaignBadge } from './components/CampaignParts';
import {
  boostedEarnsLink,
  campaignMessage,
  campaignView,
  describeBoost,
  describeWindow,
  takesVouchers,
  TRANSITIONS,
  transitionsFor,
  type Campaign,
  type CampaignTransition,
} from './domain/campaigns';
import {
  useCampaign,
  useCampaignFigures,
  useCampaignTransition,
  useCampaignVoucherAction,
  type CampaignVoucherAction,
} from './hooks/useCampaigns';

const plural = (n: number, word: string) => `${fmtNumber(n)} ${word}${n === 1 ? '' : 's'}`;

/** What each Owner transition does, said in its confirm. */
const TRANSITION_NOTES: Record<CampaignTransition, string> = {
  activate:
    'Activating approves it. Its earn boost applies during its window, when your system names the campaign on an earn.',
  pause: 'The earn boost stops until you resume. Its vouchers keep their own state.',
  resume: 'The earn boost applies again until the campaign ends.',
  end: 'It ends now and can never run again. Live vouchers keep their own dates.',
  archive:
    'It takes no new vouchers and none of its vouchers can go live. Live vouchers keep their own dates. There is no undo.',
};

/**
 * One campaign (OCT-350): its window and boost, the Owner's transitions, its vouchers with the
 * batch actions for all of them at once, and its ID for the merchant's developers.
 */
/**
 * What the campaign did (W-7), as the Campaigns list counts it: the earns it boosted and their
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
  if (!figures.data || !row) return null;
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
      aria-label="Results"
      className="mb-4 grid gap-4 rounded-box border border-base-300 bg-base-100 p-5 sm:grid-cols-4"
    >
      {campaign.multiplierBps !== null && (
        <>
          {figure('Boosted earns', row.boostedEarns, earns)}
          {figure('Points from them', row.boostedPoints, earns)}
        </>
      )}
      {figure('Vouchers claimed', row.vouchersClaimed)}
      {figure('Vouchers used', row.vouchersRedeemed)}
      <p className="text-xs opacity-60 sm:col-span-4">
        Confirmed activity{partial ? ' in the last 12 months' : ' since the campaign started'}.
        {campaign.multiplierBps !== null && ' Boosted earns open on Transactions.'}
      </p>
    </section>
  );
}

export default function CampaignDetailPage() {
  const { campaignId = '' } = useParams();
  const navigate = useNavigate();
  const { owner, organization, slug } = useOrganization();
  const now = useNow(30_000);
  const permissionsOf = useRewardPermissions();
  const detail = useCampaign(campaignId);
  // The id only: a name is text someone wrote, and this goes in as the user's own words.
  useTellAssistant(detail.data ? `Campaign with id ${detail.data.id}` : null, detail.data?.name);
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
        const summary = {
          activate: submits ? 'sent for approval' : 'publishing',
          pause: 'paused',
          resume: 'resumed',
          archive: 'archived',
        }[action];
        const text = `${plural(done, 'voucher')} ${summary}`;
        if (failed)
          notify.error(new Error(`${plural(failed, 'voucher')} not done: see the list`), text);
        else notify.success(text);
      },
      onError: (error) => {
        setBulk(null);
        notify.error(new Error(campaignMessage(error)), 'Could not update the vouchers');
      },
    });

  const back = (
    <Link to=".." relative="path" className="link mt-6 inline-flex items-center gap-1 text-sm">
      <ArrowLeft /> Campaigns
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
          label="Loading the campaign"
          block
          className="min-h-64"
        />
      </>
    );

  const campaign = detail.data;
  const view = campaignView(campaign, now);
  const open = takesVouchers(campaign, now);
  const transitions = owner ? transitionsFor(campaign, now) : [];
  const counts = batchActions(campaign.vouchers);
  const toActivate = counts.drafts + (owner ? counts.waiting : 0);
  const busy = run.isPending || transition.isPending;

  return (
    <>
      {back}
      <PageHeader
        title={campaign.name}
        description={campaign.description ?? describeWindow(campaign)}
        actions={
          <>
            <HistoryLink targetType="campaign" targetId={campaign.id} />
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
                disabled={busy}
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
          <p className="text-sm opacity-60">Status</p>
          <CampaignBadge campaign={campaign} className="mt-1" />
          {campaign.approvedAt && (
            <p className="mt-1 text-xs opacity-60">Approved {fmtDateTime(campaign.approvedAt)}</p>
          )}
        </div>
        <div>
          <p className="text-sm opacity-60">Window</p>
          <p className="mt-1 font-medium">{describeWindow(campaign)}</p>
          <p className="text-xs opacity-60">
            {fmtDateTime(campaign.startsAt)} to {fmtDateTime(campaign.endsAt)}
          </p>
        </div>
        <div>
          <p className="text-sm opacity-60">Earn boost</p>
          <p className="mt-1 font-medium">{describeBoost(campaign)}</p>
          {campaign.multiplierBps !== null && (
            <p className="text-xs opacity-60">
              {campaign.earnBoostLive ? 'Applying now.' : 'Not applying right now.'} Limited by your
              points budget.
            </p>
          )}
        </div>
      </section>

      {view !== 'DRAFT' && view !== 'EXPIRED' && <CampaignResults campaign={campaign} />}

      {view === 'DRAFT' && !owner && (
        <p role="note" className="alert alert-soft mb-4 text-sm">
          Only your Owner can activate it. It is waiting in their notifications.
        </p>
      )}

      {view === 'EXPIRED' && (
        <p role="note" className="alert alert-soft mb-4 text-sm">
          Its window passed while it was a draft, so it can only be archived.
          {owner ? '' : ' Ask your Owner to archive it.'}
        </p>
      )}
      {!open && view !== 'EXPIRED' && (
        <p role="note" className="alert alert-soft mb-4 text-sm">
          This campaign has closed: it takes no new vouchers and none of its vouchers can go live.
          Live vouchers keep their own dates.
        </p>
      )}

      <section className="mb-4 flex flex-col gap-2 rounded-box border border-base-300 bg-base-100 p-4 text-sm">
        <h2 className="flex items-center gap-2 font-semibold">
          <Code size={18} aria-hidden /> Developers
        </h2>
        <p className="opacity-70">
          The earn boost only applies when your system sends this campaign ID with an earn. Earns
          without it get the usual points.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-field bg-base-200 px-2 py-1 font-mono text-xs break-all">
            {campaign.id}
          </code>
          <CopyButton value={campaign.id} label="Copy ID" />
        </div>
      </section>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="font-semibold">
            Vouchers <span className="font-normal opacity-60">({campaign.vouchers.length})</span>
          </h2>
          {campaign.vouchers.length > 0 && (
            <Link
              to={campaignVouchersPath(slug, campaign.id)}
              className="link link-primary text-sm"
            >
              Open in Vouchers
            </Link>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {open && (
            <>
              <Button
                className="btn-ghost btn-sm"
                disabled={busy}
                onClick={() => setImporting(true)}
              >
                <FileArrowUp size={16} className="mr-1.5" /> Import CSV
              </Button>
              <Button
                className="btn-outline btn-sm"
                disabled={busy}
                onClick={() => {
                  setPanel({ type: 'create', campaignId: campaign.id });
                  setPanelOpen(true);
                }}
              >
                <Plus size={16} className="mr-1.5" /> New voucher
              </Button>
            </>
          )}
          {counts.drafts + counts.waiting + counts.live > 0 && (
            <Button className="btn-ghost btn-sm" disabled={busy} onClick={() => setBulk('archive')}>
              Archive all
            </Button>
          )}
          {owner && counts.resumable > 0 && (
            <Button
              className="btn-outline btn-sm"
              disabled={busy}
              onClick={() => setBulk('resume')}
            >
              <Play size={16} className="mr-1.5" /> Resume all ({counts.resumable})
            </Button>
          )}
          {owner && counts.pausable > 0 && (
            <Button className="btn-outline btn-sm" disabled={busy} onClick={() => setBulk('pause')}>
              <Pause size={16} className="mr-1.5" /> Pause all ({counts.pausable})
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
              {submits ? `Submit for approval (${counts.drafts})` : `Activate all (${toActivate})`}
            </Button>
          )}
        </div>
      </div>

      {campaign.vouchers.length === 0 ? (
        <EmptyState
          title="No vouchers in this campaign"
          description={
            open
              ? 'Add vouchers here: a voucher joins a campaign only when it is created.'
              : 'It has closed, so it takes no new vouchers.'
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
                    {editable ? 'Edit' : 'View'}
                  </Button>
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
            ? `Submit ${plural(counts.drafts, 'voucher')}?`
            : `Activate ${plural(toActivate, 'voucher')}?`
        }
        description={
          submits
            ? 'An Owner checks them before they go live. Once approved, everything under “Locked” is published on-chain and can never change.'
            : 'Everything under “Locked” is published on-chain and can never change. Only the vouchers as listed here go live: one changed by a teammate meanwhile is left out.'
        }
        confirmLabel={submits ? 'Submit' : `Activate ${fmtNumber(toActivate)}`}
        loading={run.isPending}
        onConfirm={() => act('activate')}
      />
      <ConfirmDialog
        open={bulk === 'archive'}
        onOpenChange={(next) => !next && setBulk(null)}
        title="Archive all its vouchers?"
        description="Drafts are frozen and vouchers waiting for approval are withdrawn. Live vouchers stay live: use Pause all to stop claims. There is no undo."
        confirmLabel="Archive all"
        tone="error"
        loading={run.isPending}
        onConfirm={() => act('archive')}
      />
      <ConfirmDialog
        open={bulk === 'pause'}
        onOpenChange={(next) => !next && setBulk(null)}
        title={`Pause ${plural(counts.pausable, 'voucher')}?`}
        description="Members can't claim them until you resume. Vouchers already claimed stay usable."
        confirmLabel="Pause"
        tone="warning"
        loading={run.isPending}
        onConfirm={() => act('pause')}
      />
      <ConfirmDialog
        open={bulk === 'resume'}
        onOpenChange={(next) => !next && setBulk(null)}
        title={`Resume ${plural(counts.resumable, 'voucher')}?`}
        description="Members can claim them again."
        confirmLabel="Resume"
        loading={run.isPending}
        onConfirm={() => act('resume')}
      />
    </>
  );
}

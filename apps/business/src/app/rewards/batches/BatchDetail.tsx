import { useState } from 'react';
import { ArrowLeft, Pause, Play } from 'phosphor-react';
import { Link, useParams } from 'react-router';
import type { VoucherBatchActionResult, VoucherSeen } from '@octap/internal-sdk';
import { Button, ConfirmDialog, notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { ErrorState, PageHeader } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import {
  batchActions,
  batchProgress,
  batchTitle,
  describeOutcome,
  describeProgress,
  seenOf,
} from '../domain/batches';
import { describePoints } from '../domain/describe';
import { coreMessage } from '../domain/errors';
import { STAGES, stageOf } from '../domain/stage';
import { RewardPanel, type RewardPanelMode } from '../components/RewardPanel';
import { useBatch, useBatchAction, type BatchAction } from '../hooks/useBatches';
import { usePeople } from '../hooks/usePeople';
import { useRewardPermissions } from '../hooks/useRewards';
import { Loader } from '@/components/shared/Loader';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';
import { useBackToList } from '@/utils/listReturn';

/**
 * One import batch: its vouchers, and what can be done to all of them at once. Buttons follow the
 * approval rules: an Owner's Activate all also approves what a Developer sent for approval; a
 * Developer whose organization requires approval submits the batch instead; only an Owner pauses.
 * An Owner's Activate all sends the vouchers as shown here, so one a Developer changed meanwhile
 * comes back "changed since you reviewed it" instead of going live unseen.
 */
export default function BatchDetailPage() {
  const { batchId = '' } = useParams();
  const { owner, organization } = useOrganization();
  const people = usePeople();
  const permissionsOf = useRewardPermissions();
  const detail = useBatch(batchId);
  const run = useBatchAction(batchId);
  const [confirming, setConfirming] = useState<BatchAction | null>(null);
  // The vouchers as shown when the Owner opened Activate all. Refreshes behind the dialog don't
  // change it, so a teammate's edit meanwhile is left out instead of published unseen.
  const [seen, setSeen] = useState<VoucherSeen[]>();
  const [outcomes, setOutcomes] = useState<Record<string, VoucherBatchActionResult>>({});
  // The panel keeps its last mode while it slides away, so it closes with `panelOpen` only.
  const [panel, setPanel] = useState<RewardPanelMode | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);

  const submits = !owner && organization.voucherApprovalRequired;

  const act = (action: BatchAction) =>
    run.mutate(action === 'activate' ? { action, seen } : { action }, {
      onSuccess: (response) => {
        setOutcomes(Object.fromEntries(response.vouchers.map((v) => [v.voucherId, v])));
        setConfirming(null);
        const done = response.vouchers.filter(
          (v) => v.outcome !== 'skipped' && v.outcome !== 'failed',
        ).length;
        const failed = response.vouchers.filter((v) => v.outcome === 'failed').length;
        const outcome = action === 'activate' ? (submits ? 'submitted' : 'publishing') : action;
        const text = t(`rewards.batchDetail.done.${outcome}`, { count: done, n: fmtNumber(done) });
        if (failed)
          notify.error(
            new Error(
              t('rewards.batchDetail.failedNotDoneSeeTheList', {
                failed: countOf(failed, 'voucher'),
              }),
            ),
            text,
          );
        else notify.success(text);
      },
      onError: (error) => {
        setConfirming(null);
        notify.error(
          new Error(coreMessage(error)),
          t('rewards.batchDetail.couldNotUpdateTheBatch'),
        );
      },
    });

  if (detail.error)
    return (
      <>
        <BackLink />
        <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
      </>
    );
  if (!detail.data)
    return (
      <>
        <BackLink />
        <Loader variant="loading2" size="lg" block className="min-h-64" />
      </>
    );

  const batch = detail.data;
  const archived = Boolean(batch.archivedAt);
  const counts = batchActions(batch.vouchers);
  const progress = batchProgress(batch);
  // What Activate all sends: drafts, and for an Owner also what waits for their approval.
  const toActivate = counts.drafts + (owner ? counts.waiting : 0);
  const busy = run.isPending;
  const creator =
    people.actor(batch.createdBy)?.name ?? t('rewards.batchDetail.someoneNoLongerInTheTeam');

  return (
    <>
      <BackLink />
      <PageHeader
        title={batchTitle(batch)}
        description={`${countOf(progress.total, 'voucher')} · ${describeProgress(progress)} · ${
          batch.source === 'API' ? 'API' : t('rewards.batchDetail.console')
        } · ${creator} · ${fmtDateTime(batch.createdAt)}`}
        actions={
          <>
            {!archived && (
              <Button
                className="btn-ghost btn-sm"
                disabled={busy}
                onClick={() => setConfirming('archive')}
              >
                {t('rewards.batchDetail.archive')}
              </Button>
            )}
            {owner && counts.resumable > 0 && (
              <Button
                className="btn-outline btn-sm"
                disabled={busy}
                onClick={() => setConfirming('resume')}
              >
                <Play size={16} className="mr-1.5" />{' '}
                {t('rewards.batchDetail.resumeAllResumable', {
                  resumable: counts.resumable,
                })}
              </Button>
            )}
            {owner && counts.pausable > 0 && (
              <Button
                className="btn-outline btn-sm"
                disabled={busy}
                onClick={() => setConfirming('pause')}
              >
                <Pause size={16} className="mr-1.5" />{' '}
                {t('rewards.batchDetail.pauseAllPausable', {
                  pausable: counts.pausable,
                })}
              </Button>
            )}
            {!archived && (
              <Button
                className="btn-primary btn-sm"
                disabled={busy || (submits ? counts.drafts : toActivate) === 0}
                title={
                  toActivate === 0
                    ? t('rewards.batchDetail.nothingLeftToActivateInThis')
                    : undefined
                }
                onClick={() => {
                  setSeen(seenOf(batch.vouchers));
                  setConfirming('activate');
                }}
              >
                {submits
                  ? t('rewards.batchDetail.submitBatchForApproval', { n: counts.drafts })
                  : t('rewards.batchDetail.activateAllN', { n: toActivate })}
              </Button>
            )}
          </>
        }
      />
      {archived && (
        <p role="note" className="alert alert-soft mb-4 text-sm">
          {t('rewards.batchDetail.archivedArchivedatItsDraftsAreFrozen', {
            archivedAt: fmtDateTime(batch.archivedAt!),
          })}
        </p>
      )}
      {!submits && owner && counts.waiting > 0 && !archived && (
        <p role="status" className="alert alert-info alert-soft mb-4 text-sm">
          {t('rewards.batchDetail.waitingForYourApproval', {
            count: counts.waiting,
            n: fmtNumber(counts.waiting),
          })}
        </p>
      )}
      <ul className="animate-reveal flex flex-col divide-y divide-base-300 rounded-box border border-base-300 bg-base-100">
        {batch.vouchers.map((voucher) => {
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
                  {editable ? t('rewards.batchDetail.edit') : t('rewards.batchDetail.view')}
                </Button>
              </div>
              {last && last.outcome !== 'skipped' && (
                <p
                  className={cn('text-xs', last.outcome === 'failed' ? 'text-error' : 'opacity-70')}
                >
                  {last.outcome === 'failed' ? '✗ ' : ''}
                  {describeOutcome(last.outcome, last.reason)}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <RewardPanel
        open={panelOpen}
        mode={panel}
        onSaved={() => void detail.refetch()}
        onClose={() => setPanelOpen(false)}
      />
      <ConfirmDialog
        open={confirming === 'activate'}
        onOpenChange={(open) => !open && setConfirming(null)}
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
            ? t('rewards.batchDetail.anOwnerChecksThemBeforeThey')
            : t('rewards.batchDetail.everythingUnderLockedCanNeverChange')
        }
        confirmLabel={
          submits
            ? t('rewards.batchDetail.submit')
            : t('rewards.batchDetail.activateToactivate', {
                toActivate: fmtNumber(toActivate),
              })
        }
        loading={busy}
        onConfirm={() => act('activate')}
      >
        <ul className="flex flex-col gap-1 text-sm">
          <li>
            {t(
              submits
                ? 'rewards.batchDetail.draftsWaitForOwner'
                : 'rewards.batchDetail.draftsStartPublishing',
              { count: counts.drafts, n: fmtNumber(counts.drafts) },
            )}
          </li>
          {owner && counts.waiting > 0 && (
            <li>
              {t('rewards.batchDetail.waitingWillBePublished', {
                count: counts.waiting,
                n: fmtNumber(counts.waiting),
              })}
            </li>
          )}
          {counts.live > 0 && (
            <li>
              {t('rewards.batchDetail.liveSkipped', {
                count: counts.live,
                n: fmtNumber(counts.live),
              })}
            </li>
          )}
          {owner && (
            <li className="opacity-70">{t('rewards.batchDetail.onlyTheVouchersAsListedHere')}</li>
          )}
          {!submits && (
            <li className="opacity-70">{t('rewards.batchDetail.publishingRunsAFewAtA')}</li>
          )}
        </ul>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirming === 'archive'}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={t('rewards.batchDetail.archiveThisImport')}
        description={t('rewards.batchDetail.itCanNoLongerBeActivated')}
        confirmLabel={t('rewards.batchDetail.archive')}
        tone="error"
        loading={busy}
        onConfirm={() => act('archive')}
      >
        <ul className="flex flex-col gap-1 text-sm">
          {counts.drafts > 0 && (
            <li>
              {t('rewards.batchDetail.draftsFrozen', {
                count: counts.drafts,
                n: fmtNumber(counts.drafts),
              })}
            </li>
          )}
          {counts.waiting > 0 && (
            <li>
              {t('rewards.batchDetail.waitingWithdrawn', {
                count: counts.waiting,
                n: fmtNumber(counts.waiting),
              })}
            </li>
          )}
          {counts.live > 0 && (
            <li>
              {t('rewards.batchDetail.liveStaysLive', {
                count: counts.live,
                n: fmtNumber(counts.live),
              })}
            </li>
          )}
          <li className="opacity-70">{t('rewards.batchDetail.toUseTheseCodesLaterImport')}</li>
        </ul>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirming === 'pause'}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={t('rewards.batchDetail.pauseCount', {
          count: counts.pausable,
          n: fmtNumber(counts.pausable),
        })}
        description={t('rewards.batchDetail.membersCantClaimThemUntilYou')}
        confirmLabel={t('rewards.batchDetail.pause')}
        tone="warning"
        loading={busy}
        onConfirm={() => act('pause')}
      />
      <ConfirmDialog
        open={confirming === 'resume'}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={t('rewards.batchDetail.resumeCount', {
          count: counts.resumable,
          n: fmtNumber(counts.resumable),
        })}
        description={t('rewards.batchDetail.membersCanClaimThemAgain')}
        confirmLabel={t('rewards.batchDetail.resume')}
        loading={busy}
        onConfirm={() => act('resume')}
      />
    </>
  );
}

function BackLink() {
  const backTo = useBackToList();
  return (
    <Link to={backTo} relative="path" className="link mt-6 inline-flex items-center gap-1 text-sm">
      <ArrowLeft /> {t('rewards.batchDetail.importHistory')}
    </Link>
  );
}

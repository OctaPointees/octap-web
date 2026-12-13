import { useState, type ReactNode } from 'react';
import { LockSimple, PencilSimple } from 'phosphor-react';
import { Link } from 'react-router';
import { Button, ConfirmDialog, Modal, useExitValue } from '@octap/shared/components';
import { FormField, TextInput } from '@/components/shared/Controls';
import { UsageBar } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { refundPolicyPath } from '@/app/organization/utils';
import { describeRefundRules } from '@/app/settings/domain/refundPolicy';
import { useRefundPolicy } from '@/app/settings/hooks/useRefundPolicy';
import { fmtNumber, fmtVnd } from '@/utils/format';
import {
  describeClaimDates,
  describeOffer,
  describePoints,
  describeSupply,
  describeValidity,
} from '../domain/describe';
import { fromReward, type Reward } from '../domain/draft';
import { KINDS } from '../domain/kinds';
import { neverHeld, stageOf } from '../domain/stage';
import {
  useRewardAction,
  useRewardAvailability,
  useRewards,
  type RewardReport,
} from '../hooks/useRewards';
import { approvalChangeMessage, MISSING_APPROVAL } from '../domain/errors';
import { SubmittedBy } from './RejectionNotice';
import { t } from '@octap/shared/i18n';

export type RewardConfirmRequest = {
  action: 'activate' | 'submit' | 'approve' | 'pause' | 'reject' | 'revoke';
  reward: Reward;
};

const ACTIVATION = () => t('rewards.rewardDialogs.checkTheDetailsBelowOnceIt');

/**
 * Asks before the steps that need a second look: activating, submitting or approving, pausing,
 * rejecting, revoking.
 * Stays mounted, so it animates in and out; `request` opens it.
 */
export function RewardConfirm({
  request,
  onDone,
  onClose,
}: {
  request: RewardConfirmRequest | null;
  onDone: RewardReport;
  onClose: () => void;
}) {
  const run = useRewardAction(onDone);
  const shown = useExitValue(request);
  const [reason, setReason] = useState('');
  const [session, setSession] = useState(request);
  // Set once the action is sent, so the outcome (the voucher moving on) isn't read as a change.
  const [sent, setSent] = useState(false);
  if (request !== session) {
    setSession(request);
    setSent(false);
    if (request) setReason('');
  }
  const action = shown?.action ?? 'activate';
  const reward = shown?.reward;
  // The list as it is now: live updates (or a refresh) can change it while this dialog is open.
  const { data: rewards } = useRewards();
  const latest = reward && rewards?.find((item) => item.id === reward.id);
  // For a review, the submission the Owner is looking at must still be the one waiting. Core
  // refuses otherwise (OCT-324), but this says why before they press the button.
  // Only while open: after a successful approve the voucher has moved on, and the closing dialog
  // shouldn't flash a warning.
  const reviewGone =
    !!request &&
    !sent &&
    (action === 'approve' || action === 'reject') &&
    !!reward &&
    (!latest ||
      stageOf(latest) !== 'pending_approval' ||
      latest.approval?.id !== reward.approval?.id);
  // A review needs the submission's id. A list loaded before it was sent doesn't have it yet.
  const approvalMissing =
    !!request && (action === 'approve' || action === 'reject') && !!reward && !reward.approval;
  const asksReason = action === 'reject' || action === 'revoke';
  const reasonMissing = asksReason && !reason.trim();
  // Someone claimed it since the list was read: Core would refuse, so say why before the click.
  const claimedSince = !!request && !sent && action === 'revoke' && !!latest && !neverHeld(latest);
  const copies: Record<
    RewardConfirmRequest['action'],
    {
      title: string;
      description: string;
      confirmLabel: string;
      tone: 'primary' | 'warning' | 'error';
    }
  > = {
    activate: {
      title: t('rewards.rewardDialogs.activateThisVoucher'),
      description: ACTIVATION(),
      confirmLabel: t('rewards.rewardDialogs.activate'),
      tone: 'primary',
    },
    submit: {
      title: t('rewards.rewardDialogs.submitForApproval'),
      description: t('rewards.rewardDialogs.theOwnerReviewsTheseDetailsOnce'),
      confirmLabel: t('rewards.rewardDialogs.submit'),
      tone: 'primary',
    },
    approve: {
      title: t('rewards.rewardDialogs.approveAndActivate'),
      description: ACTIVATION(),
      confirmLabel: t('rewards.rewardDialogs.approve'),
      tone: 'primary',
    },
    pause: {
      title: t('rewards.rewardDialogs.pauseThisVoucher'),
      description: reward?.title
        ? t('rewards.rewardDialogs.membersCantClaimValueUntilYou', { value: reward.title })
        : t('rewards.rewardDialogs.membersCantClaimThisVoucherUntilYou'),
      confirmLabel: t('rewards.rewardDialogs.pause'),
      tone: 'warning',
    },
    reject: {
      title: t('rewards.rewardDialogs.sendThisVoucherBackToDraft'),
      description: t('rewards.rewardDialogs.whoeverSubmittedItSeesYourReason'),
      confirmLabel: t('rewards.rewardDialogs.reject'),
      tone: 'error',
    },
    revoke: {
      title: t('rewards.rewardDialogs.revokeThisVoucher'),
      description: t('rewards.rewardDialogs.revokeNobodyHoldsIt'),
      confirmLabel: t('rewards.rewardDialogs.revoke'),
      tone: 'error',
    },
  };

  return (
    <ConfirmDialog
      open={!!request}
      onOpenChange={(open) => !open && onClose()}
      {...copies[action]}
      loading={run.isPending}
      confirmDisabled={reviewGone || approvalMissing || reasonMissing || claimedSince}
      onConfirm={() => {
        if (!reward || reviewGone || approvalMissing || reasonMissing || claimedSince) return;
        setSent(true);
        run.mutate(
          { reward, action, reason: reason.trim() },
          {
            onSuccess: onClose,
            onError: (error) => {
              setSent(false);
              // The setting changed: this action is gone, and the card now offers the other one.
              if (approvalChangeMessage(error)) onClose();
            },
          },
        );
      }}
    >
      {reviewGone && (
        <p role="alert" className="alert alert-warning alert-soft text-sm">
          {!latest
            ? t('rewards.rewardDialogs.thisVoucherIsNoLongerIn')
            : stageOf(latest) === 'pending_approval'
              ? t('rewards.rewardDialogs.itWasSubmittedAgainWithChanges')
              : t('rewards.rewardDialogs.itWasTakenBackToDraft')}
        </p>
      )}
      {approvalMissing && !reviewGone && (
        <p role="alert" className="alert alert-warning alert-soft text-sm">
          {MISSING_APPROVAL()}
        </p>
      )}
      {claimedSince && (
        <p role="alert" className="alert alert-warning alert-soft text-sm">
          {t('rewards.rewardDialogs.revokeClaimedSince')}
        </p>
      )}
      {(action === 'approve' || action === 'reject') && reward && (
        <SubmittedBy reward={reward} className="text-sm" />
      )}
      {asksReason && (
        <FormField
          label={t('rewards.rewardDialogs.reason')}
          hint={
            action === 'revoke'
              ? t('rewards.rewardDialogs.revokeReasonHint')
              : t('rewards.rewardDialogs.required1To500Characters')
          }
        >
          <TextInput
            value={reason}
            maxLength={500}
            autoFocus
            onChange={(event) => setReason(event.target.value)}
          />
        </FormField>
      )}
      {(action === 'activate' || action === 'submit' || action === 'approve') && reward && (
        <ActivationSummary reward={reward} />
      )}
    </ConfirmDialog>
  );
}

/** One labelled fact in the activation summary. */
export function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 py-1">
      <dt className="opacity-60">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

/**
 * The refund rules this reward will lock in. Only the Owner can read the policy, so a Developer
 * sees where the terms come from instead.
 */
function RefundSummaryRows() {
  const { data: policy } = useRefundPolicy();
  if (!policy)
    return (
      <SummaryRow label={t('rewards.rewardDialogs.refunds')}>
        {t('rewards.rewardDialogs.currentRefundPolicy')}
      </SummaryRow>
    );
  return describeRefundRules(policy).map((row) => (
    <SummaryRow key={row.label} label={row.label}>
      {row.value}
    </SummaryRow>
  ));
}

/** What activating freezes on-chain, and what the Owner can still change afterwards. */
function ActivationSummary({ reward }: { reward: Reward }) {
  const draft = fromReward(reward);
  const { owner, slug } = useOrganization();
  const { icon: KindIcon, label: kindLabel } = KINDS[draft.kind];

  return (
    <div className="min-h-0 overflow-y-auto rounded-box border border-base-300 text-sm">
      <header className="flex items-center gap-3 bg-base-200/50 p-3">
        <span
          title={kindLabel}
          className="flex size-10 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary"
        >
          <KindIcon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" title={reward.title}>
            {reward.title}
          </p>
          <p className="truncate font-mono text-xs opacity-60">{reward.code}</p>
        </div>
        <span className="shrink-0 font-semibold tabular-nums">
          {describePoints(reward.pointsCost)}
        </span>
      </header>

      <section className="border-t border-base-300 px-3 py-2.5">
        <h3 className="mb-1 flex items-center gap-1.5 text-xs font-semibold">
          <LockSimple size={14} weight="fill" className="text-warning" aria-hidden />
          {t('rewards.rewardDialogs.lockedOncePublished')}
        </h3>
        <dl>
          <SummaryRow label={t('rewards.rewardDialogs.offer')}>{describeOffer(draft)}</SummaryRow>
          {draft.minOrderVnd && (
            <SummaryRow label={t('rewards.rewardDialogs.minimumOrder')}>
              {fmtVnd(Number(draft.minOrderVnd))}
            </SummaryRow>
          )}
          {draft.appliesTo && (
            <SummaryRow label={t('rewards.rewardDialogs.appliesTo')}>{draft.appliesTo}</SummaryRow>
          )}
          {draft.description && (
            <SummaryRow label={t('rewards.rewardDialogs.description')}>
              <span className="line-clamp-3">{draft.description}</span>
            </SummaryRow>
          )}
          <SummaryRow label={t('rewards.rewardDialogs.claims')}>
            {describeClaimDates(draft)}
          </SummaryRow>
          <SummaryRow label={t('rewards.rewardDialogs.validity')}>
            {describeValidity(draft)}
          </SummaryRow>
          <RefundSummaryRows />
        </dl>
        {/* Activating locks the current rules in, so this is the moment to change them. */}
        {owner && (
          <Link to={refundPolicyPath(slug)} className="link link-primary text-xs">
            {t('rewards.rewardDialogs.changeRefundPolicy')}
          </Link>
        )}
      </section>

      <section className="border-t border-base-300 px-3 py-2.5">
        <h3 className="mb-1 flex items-center gap-1.5 text-xs font-semibold">
          <PencilSimple size={14} className="text-success" aria-hidden />
          {t('rewards.rewardDialogs.canChangeLater')}
        </h3>
        <dl>
          <SummaryRow label={t('rewards.rewardDialogs.available')}>
            {reward.totalSupply == null
              ? t('rewards.rewardDialogs.unlimited')
              : fmtNumber(reward.totalSupply)}
          </SummaryRow>
          <SummaryRow label={t('rewards.rewardDialogs.perMember')}>
            {reward.perMemberLimit == null
              ? t('rewards.rewardDialogs.noLimit')
              : t('rewards.rewardDialogs.upToPermemberlimit', {
                  perMemberLimit: fmtNumber(reward.perMemberLimit),
                })}
          </SummaryRow>
        </dl>
      </section>
    </div>
  );
}

const QUICK_ADD = [10, 50, 100];

const asText = (value: number | null | undefined) => (value == null ? '' : String(value));

/**
 * Changes how many of a published reward are left, and how many one member may hold. Stays
 * mounted, so it animates in and out; `reward` opens it.
 */
export function AvailabilityDialog({
  reward: requested,
  onDone,
  onClose,
}: {
  reward: Reward | null;
  onDone: RewardReport;
  onClose: () => void;
}) {
  const reward = useExitValue(requested);
  const save = useRewardAvailability(onDone);
  const [supply, setSupply] = useState(asText(requested?.totalSupply));
  const [limit, setLimit] = useState(asText(requested?.perMemberLimit));
  const [session, setSession] = useState(requested);
  if (requested !== session) {
    setSession(requested);
    if (requested) {
      setSupply(asText(requested.totalSupply));
      setLimit(asText(requested.perMemberLimit));
    }
  }
  const claimed = reward?.claimedCount ?? 0;
  const supplyNumber = supply.trim() ? Number(supply) : null;
  const limitNumber = limit.trim() ? Number(limit) : null;
  // Core takes a positive whole number or unlimited, and never fewer than already claimed.
  const supplyError =
    supply.trim() && !(Number.isInteger(supplyNumber) && supplyNumber! >= Math.max(1, claimed))
      ? claimed > 0
        ? t('rewards.rewardDialogs.aWholeNumberAtLeastThe', {
            claimed: fmtNumber(claimed),
          })
        : t('rewards.rewardDialogs.aPositiveWholeNumberOrEmpty')
      : undefined;
  // Quick add counts from the number typed, or from what is claimed when it isn't one.
  const addBase = Number.isInteger(supplyNumber) ? supplyNumber! : claimed;
  const limitError =
    limit.trim() && !(Number.isInteger(limitNumber) && limitNumber! > 0)
      ? t('rewards.rewardDialogs.aPositiveWholeNumberOrEmpty2')
      : undefined;

  return (
    <Modal
      open={!!requested}
      onOpenChange={(open) => !open && onClose()}
      title={t('rewards.rewardDialogs.editStockAndLimits')}
      description={reward?.title}
      size="sm"
      footer={
        <>
          <Button className="btn-ghost" onClick={onClose}>
            {t('rewards.rewardDialogs.cancel')}
          </Button>
          <Button
            className="btn-primary"
            disabled={!!supplyError || !!limitError}
            loading={save.isPending}
            onClick={() =>
              reward &&
              save.mutate(
                { reward, totalSupply: supplyNumber, perMemberLimit: limitNumber },
                { onSuccess: onClose },
              )
            }
          >
            {t('rewards.rewardDialogs.save')}
          </Button>
        </>
      }
    >
      {reward && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <p className="text-sm">{describeSupply(reward)}</p>
            {reward.totalSupply != null && (
              <UsageBar value={reward.claimedCount} max={reward.totalSupply} />
            )}
          </div>
          <FormField
            label={t('rewards.rewardDialogs.stockTotal')}
            error={supplyError}
            hint={t('rewards.rewardDialogs.emptyForNoLimit')}
          >
            <TextInput
              value={supply}
              inputMode="numeric"
              placeholder={t('rewards.rewardDialogs.noLimit')}
              invalid={!!supplyError}
              onChange={(event) => setSupply(event.target.value)}
            />
          </FormField>
          <div className="-mt-3 flex gap-2">
            {QUICK_ADD.map((add) => (
              <Button
                key={add}
                className="btn-xs btn-outline min-w-0 font-normal"
                onClick={() => setSupply(String(addBase + add))}
              >
                +{add}
              </Button>
            ))}
          </div>
          <FormField
            label={t('rewards.rewardDialogs.perMember')}
            error={limitError}
            hint={t('rewards.rewardDialogs.usedVouchersCountCancelledOnesDont')}
          >
            <TextInput
              value={limit}
              inputMode="numeric"
              placeholder={t('rewards.rewardDialogs.noLimit')}
              invalid={!!limitError}
              onChange={(event) => setLimit(event.target.value)}
            />
          </FormField>
        </div>
      )}
    </Modal>
  );
}

import { Clock, XCircle } from 'phosphor-react';
import { cn } from '@/utils/cn';
import { fmtDate, fmtRelative } from '@/utils/format';
import { usePeople } from '../hooks/usePeople';
import type { Reward } from '../domain/draft';
import { stageOf } from '../domain/stage';
import { t } from '@octap/shared/i18n';

/**
 * The person's own rewards the Owner rejected, at the top of the list, so they find them without
 * hunting through Drafts. Each opens its panel, where the reason is.
 */
export function RejectedBanner({
  rewards,
  onOpen,
}: {
  rewards: Reward[];
  onOpen: (reward: Reward) => void;
}) {
  if (!rewards.length) return null;
  return (
    <section
      aria-label={t('rewards.rejectionNotice.yourRejectedVouchers')}
      className="mb-4 overflow-hidden rounded-box border border-error/30 bg-error/5"
    >
      <header className="flex items-center gap-2 px-5 py-3 text-sm font-semibold text-error">
        <XCircle size={18} weight="fill" aria-hidden />
        {rewards.length === 1
          ? t('rewards.rejectionNotice.theOwnerRejectedOneOfYour')
          : t('rewards.rejectionNotice.theOwnerRejectedLengthOfYour', {
              length: rewards.length,
            })}
      </header>
      <ul className="divide-y divide-error/15 border-t border-error/15">
        {rewards.map((reward) => (
          <li key={reward.id} className="flex items-center gap-3 px-5 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{reward.title}</span>
              <span className="block truncate text-sm opacity-70">
                {reward.approval?.reason
                  ? t('rewards.rejectionNotice.reasonReason', {
                      reason: reward.approval.reason,
                    })
                  : t('rewards.rejectionNotice.noReasonWasGiven')}
              </span>
            </span>
            <button
              type="button"
              className="btn btn-sm btn-outline btn-error shrink-0"
              onClick={() => onOpen(reward)}
            >
              {t('rewards.rejectionNotice.fixIt')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Why the Owner sent a reward back, shown at the top of its panel until it is submitted again.
 * Shows nothing for any other reward.
 */
export function RejectionNotice({ reward }: { reward: Reward | undefined }) {
  const people = usePeople();
  if (!reward || stageOf(reward) !== 'rejected') return null;
  const { reason, reviewedAt, reviewedById } = reward.approval ?? {};
  const reviewer = people.person(reviewedById);
  return (
    <div role="note" className="alert alert-error alert-soft mt-4 items-start text-sm">
      <XCircle size={20} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
      <div className="flex flex-col gap-1">
        <p className="font-semibold">
          {reviewer
            ? t('rewards.rejectionNotice.rejectedByName', {
                name: reviewer.name,
              })
            : t('rewards.rejectionNotice.theOwnerRejectedThisVoucher')}
          {reviewedAt ? t('rewards.rejectionNotice.onDate', { date: fmtDate(reviewedAt) }) : ''}
        </p>
        <p>
          {reason
            ? t('rewards.rejectionNotice.reasonReason', {
                reason: reason,
              })
            : t('rewards.rejectionNotice.noReasonWasGiven')}
        </p>
        <SubmittedBy reward={reward} />
        <p className="opacity-75">{t('rewards.rejectionNotice.changeWhatIsNeededSaveIt')}</p>
      </div>
    </div>
  );
}

/**
 * Who sent the reward for approval and when, as one line. Shows nothing for a reward that was
 * never submitted.
 */
export function SubmittedBy({ reward, className }: { reward: Reward; className?: string }) {
  const people = usePeople();
  const approval = reward.approval;
  const submitter = people.actor(approval?.submittedBy);
  if (!approval || !submitter) return null;
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-1.5', className)}>
      <span className="opacity-75">{t('rewards.rejectionNotice.submittedBy')}</span>
      <span className="font-medium" title={submitter.detail}>
        {submitter.name}
      </span>
      {submitter.detail && <span className="opacity-60">({submitter.detail})</span>}
      <span className="opacity-60">{fmtRelative(approval.submittedAt)}</span>
    </p>
  );
}

/**
 * Where the reward is in review, at the top of its panel: who submitted it while it waits, or who
 * approved it once it has gone through. Rejections have `RejectionNotice` instead.
 */
export function ApprovalNotice({ reward }: { reward: Reward | undefined }) {
  const people = usePeople();
  if (!reward?.approval) return null;
  const stage = stageOf(reward);
  if (stage === 'pending_approval')
    return (
      <div role="note" className="alert alert-warning alert-soft mt-4 items-start text-sm">
        <Clock size={20} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
        <div className="flex flex-col gap-1">
          <p className="font-semibold">
            {t('rewards.rejectionNotice.waitingForTheOwnerToApprove')}
          </p>
          <SubmittedBy reward={reward} />
        </div>
      </div>
    );
  const reviewer = people.person(reward.approval.reviewedById);
  if (reward.approval.status !== 'APPROVED' || !reviewer) return null;
  return (
    <div className="mt-4 flex flex-col gap-0.5 text-sm">
      <SubmittedBy reward={reward} />
      <p className="flex flex-wrap items-baseline gap-x-1.5">
        <span className="opacity-75">{t('rewards.rejectionNotice.approvedBy')}</span>
        <span className="font-medium">{reviewer.name}</span>
        {reward.approval.reviewedAt && (
          <span className="opacity-60">
            {t('rewards.rejectionNotice.onReviewedat', {
              reviewedAt: fmtDate(reward.approval.reviewedAt),
            })}
          </span>
        )}
      </p>
    </div>
  );
}

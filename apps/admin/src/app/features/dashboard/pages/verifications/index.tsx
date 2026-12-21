import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import type { PlatformVerification } from '@octap/internal-sdk';
import { dateFnsLocale, t } from '@octap/shared/i18n';
import { useVerificationQueue, verificationKeys } from './hooks';
import { CheckDetails } from './CheckDetails';
import { MachineCheck } from './MachineCheck';
import { LetterChecklist } from './Papers';
import { ReasonOptions } from '../requests/components/ReasonOptions';

const OUTCOME: Record<string, string> = {
  PASSED: 'badge-success',
  REVIEW: 'badge-warning',
  FAILED: 'badge-error',
};

/** When the item came to review: an authorized person's papers, its newest eKYC attempt, or its certificate. */
const sentAt = (item: PlatformVerification) =>
  item.authorization?.sentAt ?? item.attempt?.createdAt ?? item.certificate?.uploadedAt;

/**
 * Requests' second tab (`/requests?tab=verifications`, formerly `/verifications`): identity checks a
 * System Admin decides. The queue holds active organizations'
 * checks waiting for review: authorization papers, a certificate OCR couldn't confirm, or a tax ID
 * or CCCD clash. A new organization's check isn't queued here: it is decided with its application,
 * in the Requests tab. One whose eKYC hasn't passed is never decided by hand: the person tries again
 * (2026-12-21). Any organization's check is read on its partner page's Legal tab. Approving verifies the organization and
 * approves its pending request; rejecting rejects both, except a certificate or papers, which go
 * back to the person with the reason to correct. Kept photos stay their 30 days.
 */
export function VerificationsPage() {
  return <Queue />;
}

/**
 * The waiting checks, oldest first: each organization's console stays blocked until it is decided,
 * so the longest wait comes first.
 */
function Queue() {
  const queue = useVerificationQueue();
  const [openedId, setOpenedId] = useState<string | null>(null);
  const items = [...(queue.data ?? [])].sort(
    (a, b) => new Date(sentAt(a) ?? 0).getTime() - new Date(sentAt(b) ?? 0).getTime(),
  );
  const opened = items.find((item) => item.organizationId === openedId) ?? items[0];

  if (queue.isPending)
    return <p className="p-6 text-sm opacity-70">{t('dashboard.verifications.loading')}</p>;
  if (queue.isError)
    return (
      <div role="alert" className="alert alert-error m-6">
        {queue.error instanceof Error
          ? queue.error.message
          : t('dashboard.verifications.couldNotBeLoaded')}
      </div>
    );
  if (items.length === 0)
    return (
      <p className="m-6 rounded-box border border-dashed border-base-300 p-8 text-center text-sm opacity-70">
        {t('dashboard.verifications.noneWaiting')}
      </p>
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <ul aria-label={t('requests.tabs.verifications')} className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.organizationId}>
            <button
              type="button"
              aria-current={item === opened || undefined}
              onClick={() => setOpenedId(item.organizationId)}
              className="w-full rounded-box border border-base-300 p-3 text-left hover:bg-base-200 aria-current:border-primary"
            >
              <span className="block truncate font-medium">{item.organizationName}</span>
              <span className="block truncate text-xs opacity-65">
                {item.applicantName}
                {sentAt(item) &&
                  ` · ${t('dashboard.verifications.waitingFor', { time: formatDistanceToNow(new Date(sentAt(item)!), { locale: dateFnsLocale() }) })}`}
              </span>
              <span
                className={`badge badge-soft badge-xs mt-1 ${item.authorization ? 'badge-warning' : !item.attempt ? 'badge-info' : OUTCOME[item.attempt.outcome]}`}
              >
                {item.authorization
                  ? t('dashboard.verifications.papers.badge')
                  : !item.attempt || item.attempt.outcome === 'PASSED'
                    ? t('dashboard.verifications.certificateToConfirm')
                    : item.attempt.outcome === 'FAILED'
                      ? t('dashboard.verifications.outOfTries')
                      : item.attempt.reasons.includes('not_legal_representative')
                        ? t('dashboard.verifications.notTheRepresentative')
                        : t('dashboard.verifications.unclear')}
              </span>
              {item.claimConflict && (
                <span className="badge badge-soft badge-error badge-xs mt-1 ml-1">
                  {item.claimConflict === 'TAX_ID'
                    ? t('dashboard.verifications.taxIdTaken')
                    : t('dashboard.verifications.cccdTaken')}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {opened && <Review key={opened.organizationId} item={opened} />}
    </div>
  );
}

function Review({ item }: { item: PlatformVerification }) {
  return (
    <article className="grid gap-5">
      <header>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">{item.organizationName}</h2>
          <Link to={`/partners/${item.organizationId}/legal`} className="link link-primary text-sm">
            {t('dashboard.verifications.openPartner')}
          </Link>
        </div>
        <p className="text-sm opacity-70">
          {item.organizationSlug} ·{' '}
          {item.organizationStatus === 'PENDING_APPROVAL'
            ? t('dashboard.verifications.newOrganization')
            : t('dashboard.verifications.activeOrganization')}{' '}
          ·{' '}
          {t('dashboard.verifications.appliedBy', {
            name: item.applicantName,
            email: item.applicantEmail,
          })}{' '}
          · {t('dashboard.verifications.tries', { count: item.attempts })}
        </p>
      </header>

      {item.claimConflict && (
        <div role="alert" className="alert alert-warning text-sm">
          {item.claimConflict === 'TAX_ID'
            ? t('dashboard.verifications.taxIdTakenExplained')
            : t('dashboard.verifications.cccdTakenExplained')}
        </div>
      )}

      <MachineCheck item={item} />
      <CheckDetails item={item} />
      {item.authorization?.status === 'PENDING' && <LetterChecklist />}
      <Decision
        organizationId={item.organizationId}
        approveBlocked={!!item.claimConflict}
        sendsBack={item.certificate?.status === 'PENDING'}
      />
    </article>
  );
}

/**
 * Approve or reject, with a reason the applicant sees. Approval is refused while another account's
 * verified organization holds the same tax ID or CCCD. Rejecting an authorized person's papers sends
 * them back to be corrected rather than ending the verification, as does a waiting certificate.
 */
function Decision({
  organizationId,
  approveBlocked,
  sendsBack = false,
}: {
  organizationId: string;
  approveBlocked: boolean;
  /** A certificate waits, alone or with an authorized person's papers: rejecting it isn't final. */
  sendsBack?: boolean;
}) {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  // A new picker once decided, so nothing stays picked.
  const [round, setRound] = useState(0);
  const decide = useMutation({
    mutationFn: (approve: boolean) =>
      unwrap(
        approve
          ? api.platform.approveVerifications({ organizationId, body: { reason } })
          : api.platform.rejectVerifications({ organizationId, body: { reason } }),
      ),
    onSuccess: (_result, approved) => {
      notify.success(
        approved
          ? t('dashboard.verifications.identityApproved')
          : sendsBack
            ? t('dashboard.verifications.papers.sentBackDone')
            : t('dashboard.verifications.identityRejected'),
      );
      setReason('');
      setRound((value) => value + 1);
      void queryClient.invalidateQueries({ queryKey: verificationKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
    onError: (cause) => notify.error(cause, t('dashboard.verifications.decisionNotSaved')),
  });

  return (
    <section className="grid gap-3 rounded-box border border-base-300 p-4 text-sm">
      <ReasonOptions
        key={round}
        list={sendsBack ? 'sendBack' : 'rejectApplication'}
        extra={['approveApplication']}
        label={t('dashboard.verifications.reasonShownToTheApplicant')}
        onChange={setReason}
        disabled={decide.isPending}
      />
      <div className="flex justify-end gap-3">
        <Button
          className="btn-error btn-outline"
          loading={decide.isPending && decide.variables === false}
          disabled={!reason.trim() || decide.isPending}
          onClick={() => decide.mutate(false)}
        >
          {sendsBack
            ? t('dashboard.verifications.papers.sendBack')
            : t('dashboard.verifications.reject')}
        </Button>
        <Button
          className="btn-primary"
          loading={decide.isPending && decide.variables === true}
          disabled={!reason.trim() || decide.isPending || approveBlocked}
          onClick={() => decide.mutate(true)}
        >
          {t('dashboard.verifications.approve')}
        </Button>
      </div>
    </section>
  );
}

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import type { PlatformVerification } from '@octap/internal-sdk';
import { dateFnsLocale, t } from '@octap/shared/i18n';
import { useVerificationQueue, verificationKeys } from './hooks';
import { CheckDetails } from './CheckDetails';

const OUTCOME: Record<string, string> = {
  PASSED: 'badge-success',
  REVIEW: 'badge-warning',
  FAILED: 'badge-error',
};

/** When the item came to review: its newest eKYC attempt, or its certificate. */
const sentAt = (item: PlatformVerification) =>
  item.attempt?.createdAt ?? item.certificate?.uploadedAt;

/**
 * `/verifications`: identity checks OctaP must decide by hand. Each shows what the eKYC service
 * read from the CCCD, its scores and reasons, and the photos (every photo opened is audited). A
 * company also shows its business registration certificate, to confirm it is genuine and says what
 * was typed. Approving verifies the organization (accepting the certificate) and approves its
 * pending request; rejecting a pending request rejects it too. The photos are deleted with the
 * decision.
 */
export function VerificationsPage() {
  const queue = useVerificationQueue();
  const [openedId, setOpenedId] = useState<string | null>(null);
  const items = queue.data ?? [];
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
      <ul aria-label={t('dashboard.dashboard.identityChecks')} className="flex flex-col gap-2">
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
                  ` · ${formatDistanceToNow(new Date(sentAt(item)!), { addSuffix: true, locale: dateFnsLocale() })}`}
              </span>
              <span
                className={`badge badge-soft badge-xs mt-1 ${item.renewal || !item.attempt ? 'badge-info' : OUTCOME[item.attempt.outcome]}`}
              >
                {item.renewal
                  ? t('dashboard.verifications.nextLetter')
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
  const { api } = useAuth();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const decide = useMutation({
    mutationFn: (approve: boolean) =>
      unwrap(
        approve
          ? api.platform.approveVerifications({
              organizationId: item.organizationId,
              body: { reason },
            })
          : api.platform.rejectVerifications({
              organizationId: item.organizationId,
              body: { reason },
            }),
      ),
    // A rejected next letter leaves the company verified: say what was decided, not its status.
    onSuccess: (_result, approved) => {
      notify.success(
        approved
          ? t('dashboard.verifications.identityApproved')
          : t('dashboard.verifications.identityRejected'),
      );
      setReason('');
      void queryClient.invalidateQueries({ queryKey: verificationKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
    onError: (cause) => notify.error(cause, t('dashboard.verifications.decisionNotSaved')),
  });

  return (
    <article className="grid gap-5">
      <header>
        <h2 className="text-lg font-semibold">{item.organizationName}</h2>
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

      {item.renewal && (
        <div role="status" className="alert alert-info text-sm">
          {t('dashboard.verifications.nextLetterExplained')}
        </div>
      )}
      {item.claimConflict && (
        <div role="alert" className="alert alert-warning text-sm">
          {item.claimConflict === 'TAX_ID'
            ? t('dashboard.verifications.taxIdTakenExplained')
            : t('dashboard.verifications.cccdTakenExplained')}
        </div>
      )}

      <CheckDetails item={item} />

      <section className="grid gap-3 rounded-box border border-base-300 p-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('dashboard.verifications.reasonShownToTheApplicant')}
          <textarea
            className="textarea w-full font-normal"
            rows={2}
            maxLength={1000}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <div className="flex justify-end gap-3">
          <Button
            className="btn-error btn-outline"
            loading={decide.isPending && decide.variables === false}
            disabled={!reason.trim() || decide.isPending}
            onClick={() => decide.mutate(false)}
          >
            {t('dashboard.verifications.reject')}
          </Button>
          <Button
            className="btn-primary"
            loading={decide.isPending && decide.variables === true}
            disabled={!reason.trim() || decide.isPending || !!item.claimConflict}
            onClick={() => decide.mutate(true)}
          >
            {t('dashboard.verifications.approve')}
          </Button>
        </div>
      </section>
    </article>
  );
}

import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { dateFnsLocale, t } from '@octap/shared/i18n';
import { cn } from '@octap/shared/utils';
import { CheckDetails } from '../../verifications/CheckDetails';
import { reasonCheck, reasonLabel } from '../../verifications/reasons';
import { LetterChecklist, SendPapersBack } from '../../verifications/Papers';
import { MachineCheck } from '../../verifications/MachineCheck';
import { VERIFICATIONS_PATH } from '../queue';
import type { PriorRejection } from './PriorRejectionMark';

const STATUS_TONE: Record<string, string> = {
  NOT_VERIFIED: 'badge-neutral',
  IN_REVIEW: 'badge-warning',
  VERIFIED: 'badge-success',
};
const OUTCOME_TONE: Record<string, string> = {
  PASSED: 'badge-success',
  REVIEW: 'badge-warning',
  FAILED: 'badge-error',
};
const when = (iso: string) => format(new Date(iso), 'PPp', { locale: dateFnsLocale() });
const score = (value: number | null) => (value === null ? '–' : value.toFixed(2));

/**
 * A request's identity check, for the System Admin deciding it: eKYC of the person (and eKYB, the
 * business registration certificate, for a company), whatever its state. The latest check in full,
 * every attempt, and every decision on it. On a waiting application (`application`) the check is
 * decided with it: approving the application approves a check waiting for review, rejecting it
 * rejects both, and an authorized person's papers can be sent back here. Otherwise deciding the check
 * stays in Identity checks.
 */
export function IdentityCheck({
  organizationId,
  application = false,
  onSentBack,
  priorRejections,
}: {
  organizationId: string;
  /** Shown on an application still waiting for its decision. */
  application?: boolean;
  /** Runs once its papers are sent back. */
  onSentBack?: () => void;
  /** Earlier rejected applications with the same CCCD or tax ID; undefined when not known. */
  priorRejections?: PriorRejection[];
}) {
  const { api } = useAuth();
  const detail = useQuery({
    queryKey: ['platform', 'verifications', organizationId, 'detail'],
    queryFn: () => unwrap(api.platform.detailVerifications({ organizationId })),
    staleTime: 30_000,
  });

  return (
    <section aria-label={t('requests.identityCheck.title')} className="flex flex-col gap-4 text-sm">
      {detail.isPending ? (
        <p className="rounded-box border border-base-300 p-4 opacity-70">
          {t('requests.identityCheck.loading')}
        </p>
      ) : detail.isError ? (
        <p role="alert" className="rounded-box border border-error/40 p-4 text-error">
          {detail.error instanceof Error
            ? detail.error.message
            : t('requests.identityCheck.couldNotLoad')}
        </p>
      ) : (
        <>
          {/* The machine's checks first: what it compared and scored, then what is left to a person. */}
          {detail.data.check && (
            <MachineCheck
              item={detail.data.check}
              history={detail.data.history}
              priorRejections={priorRejections}
            />
          )}

          <div className="flex flex-col gap-3 rounded-box border border-base-300 p-4">
            <header className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{t('requests.identityCheck.evidence')}</h3>
              <span
                className={cn(
                  'badge badge-sm badge-soft font-semibold',
                  STATUS_TONE[detail.data.verificationStatus],
                )}
              >
                {t(`requests.review.verification.${detail.data.verificationStatus}`)}
              </span>
            </header>
            <p className="opacity-70">
              {detail.data.verificationStatus === 'VERIFIED'
                ? t('requests.identityCheck.verifiedOn', {
                    when: detail.data.verifiedAt ? when(detail.data.verifiedAt) : '–',
                  })
                : detail.data.verificationStatus === 'IN_REVIEW'
                  ? application
                    ? t('requests.identityCheck.decidedWithTheApplication')
                    : t('requests.identityCheck.waitingInReview')
                  : detail.data.check
                    ? t('requests.identityCheck.notPassedYet')
                    : t('requests.identityCheck.notStarted')}
              {detail.data.verificationStatus === 'IN_REVIEW' && !application && (
                <>
                  {' '}
                  <Link to={VERIFICATIONS_PATH} className="link link-primary">
                    {t('requests.identityCheck.openIdentityChecks')}
                  </Link>
                </>
              )}
            </p>

            {detail.data.check && (
              <div className="grid gap-4">
                <CheckDetails item={detail.data.check} />
                {application && detail.data.check.authorization?.status === 'PENDING' && (
                  <LetterChecklist />
                )}
                {application &&
                  detail.data.verificationStatus === 'IN_REVIEW' &&
                  detail.data.check.certificate?.status === 'PENDING' && (
                    <SendPapersBack organizationId={organizationId} onDone={onSentBack} />
                  )}
              </div>
            )}
          </div>

          {(detail.data.history.length > 0 || detail.data.reviews.length > 0) && (
            <details className="group rounded-box border border-base-300">
              <summary className="cursor-pointer list-none px-4 py-3 font-semibold marker:hidden">
                <span className="mr-2 inline-block transition-transform group-open:rotate-90">
                  ›
                </span>
                {t('requests.identityCheck.historySummary', {
                  attempts: detail.data.history.length,
                  decisions: detail.data.reviews.length,
                })}
              </summary>
              <div className="flex flex-col gap-4 border-t border-base-300 p-4">
                {detail.data.history.length > 0 && (
                  <div className="overflow-x-auto">
                    <h4 className="mb-1 font-medium">
                      {t('requests.identityCheck.attempts', { count: detail.data.history.length })}
                    </h4>
                    <table className="table table-xs">
                      <thead>
                        <tr>
                          <th>{t('requests.identityCheck.when')}</th>
                          <th>{t('requests.identityCheck.outcome')}</th>
                          <th>{t('requests.identityCheck.nameRead')}</th>
                          <th className="text-right">{t('requests.identityCheck.scores')}</th>
                          <th>{t('requests.identityCheck.reasons')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.data.history.map((attempt) => (
                          <tr key={attempt.id}>
                            <td className="whitespace-nowrap">{when(attempt.createdAt)}</td>
                            <td>
                              <span
                                className={cn(
                                  'badge badge-soft badge-xs',
                                  OUTCOME_TONE[attempt.outcome],
                                )}
                              >
                                {t(`requests.identityCheck.outcomes.${attempt.outcome}`)}
                              </span>
                            </td>
                            <td>{attempt.idCard?.fullName ?? '–'}</td>
                            <td className="text-right tabular-nums whitespace-nowrap">
                              {score(attempt.faceMatchScore)} / {score(attempt.liveScore)}
                            </td>
                            <td>
                              {attempt.reasons.length === 0
                                ? '–'
                                : attempt.reasons.map((code) => (
                                    <span
                                      key={code}
                                      title={reasonCheck(code) ?? code}
                                      className="badge badge-ghost badge-sm mr-1 mb-1 h-auto"
                                    >
                                      {reasonLabel(code)}
                                    </span>
                                  ))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {detail.data.reviews.length > 0 && (
                  <div>
                    <h4 className="mb-1 font-medium">{t('requests.identityCheck.decisions')}</h4>
                    <ul className="flex flex-col gap-1.5">
                      {detail.data.reviews.map((review) => (
                        <li key={review.decidedAt}>
                          <span
                            className={cn(
                              'font-semibold',
                              review.approved ? 'text-success' : 'text-error',
                            )}
                          >
                            {review.approved
                              ? t('requests.identityCheck.approved')
                              : t('requests.identityCheck.rejected')}
                          </span>{' '}
                          <span className="opacity-70">
                            {t('requests.identityCheck.byOn', {
                              who: review.reviewerEmail ?? '–',
                              when: when(review.decidedAt),
                            })}
                          </span>
                          <span className="block">{review.reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </details>
          )}
        </>
      )}
    </section>
  );
}

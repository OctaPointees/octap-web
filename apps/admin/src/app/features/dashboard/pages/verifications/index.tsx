import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { OctapError, type PlatformVerification } from '@octap/internal-sdk';
import { dateFnsLocale, t } from '@octap/shared/i18n';
import { useVerificationQueue, verificationKeys } from './hooks';
import { CheckDetails } from './CheckDetails';
import { LetterChecklist } from './Papers';
import { IdentityCheck } from '../requests/components/IdentityCheck';
import { ReasonPicker } from '../requests/components/ReasonPicker';

const OUTCOME: Record<string, string> = {
  PASSED: 'badge-success',
  REVIEW: 'badge-warning',
  FAILED: 'badge-error',
};

/** When the item came to review: an authorized person's papers, its newest eKYC attempt, or its certificate. */
const sentAt = (item: PlatformVerification) =>
  item.authorization?.sentAt ?? item.attempt?.createdAt ?? item.certificate?.uploadedAt;

const ORGANIZATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Requests' second tab (`/requests?tab=verifications`, formerly `/verifications`): identity checks a
 * System Admin decides. The queue holds active organizations'
 * checks waiting for review: a certificate or papers an authorized person uploaded. A new
 * organization's check isn't queued here: it is decided with its application, in Requests. Any
 * organization can be opened by its ID to read its check. One whose eKYC hasn't passed is never
 * decided by hand: the person tries again (2026-12-21). Approving verifies the organization and
 * approves its pending request; rejecting rejects both, except a certificate or papers, which go
 * back to the person with the reason to correct. Kept photos stay their 30 days.
 */
export function VerificationsPage() {
  const [byId, setById] = useState<string | null>(null);
  return (
    <div className="grid gap-6">
      <OpenById onOpen={setById} />
      {byId ? <ByHand key={byId} organizationId={byId} onClose={() => setById(null)} /> : <Queue />}
    </div>
  );
}

/** The organization ID from an email with documents: opens it for a decision by hand. */
function OpenById({ onOpen }: { onOpen: (organizationId: string) => void }) {
  const [value, setValue] = useState('');
  const id = value.trim();
  const valid = ORGANIZATION_ID.test(id);
  const open = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (valid) onOpen(id.toLowerCase());
  };
  return (
    <form onSubmit={open} className="flex flex-wrap items-end gap-3">
      <label className="flex min-w-72 flex-1 flex-col gap-1.5 text-sm font-medium">
        {t('dashboard.verifications.byId.label')}
        <input
          className="input w-full font-mono font-normal"
          name="organizationId"
          autoComplete="off"
          spellCheck={false}
          placeholder="00000000-0000-0000-0000-000000000000"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <span className="text-xs font-normal opacity-60">
          {value && !valid
            ? t('dashboard.verifications.byId.notAnId')
            : t('dashboard.verifications.byId.hint')}
        </span>
      </label>
      <Button type="submit" className="btn-outline mb-5" disabled={!valid}>
        {t('dashboard.verifications.byId.open')}
      </Button>
    </form>
  );
}

/** One organization opened by ID: what its checks found, and the decision by hand. */
function ByHand({ organizationId, onClose }: { organizationId: string; onClose: () => void }) {
  const { api } = useAuth();
  // The same query `IdentityCheck` reads: one request for both.
  const detail = useQuery({
    queryKey: ['platform', 'verifications', organizationId, 'detail'],
    queryFn: () => unwrap(api.platform.detailVerifications({ organizationId })),
    staleTime: 30_000,
  });
  const status = detail.data?.verificationStatus;
  const notFound =
    detail.error instanceof OctapError && [400, 404].includes(detail.error.status ?? 0);

  return (
    <article className="grid gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            {detail.data?.check?.organizationName ?? t('dashboard.verifications.byId.title')}
          </h2>
          <p className="font-mono text-xs opacity-70">{organizationId}</p>
        </div>
        <Button className="btn-ghost btn-sm" onClick={onClose}>
          {t('dashboard.verifications.byId.backToQueue')}
        </Button>
      </header>
      {notFound ? (
        <p role="alert" className="alert alert-warning text-sm">
          {t('dashboard.verifications.byId.notFound')}
        </p>
      ) : (
        <>
          <IdentityCheck organizationId={organizationId} />
          {status === 'NOT_VERIFIED' ? (
            <div role="status" className="alert alert-info text-sm">
              {t('dashboard.verifications.byId.notPassed')}
            </div>
          ) : status === 'IN_REVIEW' ? (
            <>
              {detail.data?.check?.authorization?.status === 'PENDING' && <LetterChecklist />}
              <Decision
                organizationId={organizationId}
                approveBlocked={!!detail.data?.check?.claimConflict}
                sendsBack={
                  status === 'IN_REVIEW' && detail.data?.check?.certificate?.status === 'PENDING'
                }
              />
            </>
          ) : status ? (
            <p className="text-sm opacity-70">{t('dashboard.verifications.byId.decidedAlready')}</p>
          ) : null}
        </>
      )}
    </article>
  );
}

/** The checks sent to review before 2026-12-19. */
function Queue() {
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

      {item.claimConflict && (
        <div role="alert" className="alert alert-warning text-sm">
          {item.claimConflict === 'TAX_ID'
            ? t('dashboard.verifications.taxIdTakenExplained')
            : t('dashboard.verifications.cccdTakenExplained')}
        </div>
      )}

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
      <ReasonPicker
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

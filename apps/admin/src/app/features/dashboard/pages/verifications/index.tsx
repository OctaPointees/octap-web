import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { consoleCredentials, unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import type { PlatformVerification } from '@octap/internal-sdk';
import { dateFnsLocale, t } from '@octap/shared/i18n';
import { useVerificationQueue, verificationKeys } from './hooks';

const OUTCOME: Record<string, string> = {
  PASSED: 'badge-success',
  REVIEW: 'badge-warning',
  FAILED: 'badge-error',
};

const PHOTO_LABEL = (name: string) =>
  name === 'front'
    ? t('dashboard.verifications.cccdFront')
    : name === 'back'
      ? t('dashboard.verifications.cccdBack')
      : t('dashboard.verifications.cameraN', { n: Number(name.replace('frame-', '')) + 1 });

const score = (value: number | null) => (value === null ? '–' : value.toFixed(2));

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
                className={`badge badge-soft badge-xs mt-1 ${item.attempt ? OUTCOME[item.attempt.outcome] : 'badge-info'}`}
              >
                {!item.attempt || item.attempt.outcome === 'PASSED'
                  ? t('dashboard.verifications.certificateToConfirm')
                  : item.attempt.outcome === 'FAILED'
                    ? t('dashboard.verifications.outOfTries')
                    : item.attempt.reasons.includes('not_legal_representative')
                      ? t('dashboard.verifications.notTheRepresentative')
                      : t('dashboard.verifications.unclear')}
              </span>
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
    onSuccess: (result) => {
      notify.success(
        result.verificationStatus === 'VERIFIED'
          ? t('dashboard.verifications.identityApproved')
          : t('dashboard.verifications.identityRejected'),
      );
      setReason('');
      void queryClient.invalidateQueries({ queryKey: verificationKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
    onError: (cause) => notify.error(cause, t('dashboard.verifications.decisionNotSaved')),
  });
  const attempt = item.attempt;
  const card = attempt?.idCard ?? null;
  const expected =
    item.organizationType === 'COMPANY'
      ? t('dashboard.verifications.companyRegisteredAs', {
          legalName: item.legalName ?? '–',
          taxId: item.taxId ?? '–',
          representative: item.representativeName ?? '–',
        })
      : (item.representativeName ?? '–');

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

      {item.certificate && (
        <section className="grid gap-2 rounded-box border border-primary/30 bg-primary/5 p-4 text-sm">
          <h3 className="font-semibold">{t('dashboard.verifications.certificate')}</h3>
          <p>
            {t('dashboard.verifications.certificateSays', {
              taxId: item.certificate.taxId,
              name: item.certificate.representativeName,
              last4: item.certificate.nationalIdLast4,
            })}
          </p>
          <p className="opacity-70">
            {attempt
              ? t('dashboard.verifications.certificateCheckWithCard')
              : t('dashboard.verifications.certificateNamesVerifiedPerson')}
          </p>
          <CertificateFile
            organizationId={item.organizationId}
            mimetype={item.certificate.mimetype}
          />
        </section>
      )}

      {attempt && (
        <dl className="grid gap-x-6 gap-y-2 rounded-box border border-base-300 p-4 text-sm sm:grid-cols-[12rem_1fr]">
          <dt className="opacity-65">{t('dashboard.verifications.registeredAs')}</dt>
          <dd>{expected}</dd>
          <dt className="opacity-65">{t('dashboard.verifications.cccdOnFile')}</dt>
          <dd>
            {item.nationalIdLast4
              ? `••••••••${item.nationalIdLast4}`
              : t('dashboard.verifications.none')}
          </dd>
          <dt className="opacity-65">{t('dashboard.verifications.readFromTheCccd')}</dt>
          <dd>
            {card
              ? [
                  card.fullName ?? t('dashboard.verifications.nameUnreadable'),
                  card.nationalIdLast4
                    ? `••••••••${card.nationalIdLast4}`
                    : t('dashboard.verifications.numberUnreadable'),
                  card.dateOfBirth && t('dashboard.verifications.born', { date: card.dateOfBirth }),
                  card.expiryDate &&
                    t('dashboard.verifications.expires', { date: card.expiryDate }),
                ]
                  .filter(Boolean)
                  .join(' · ')
              : t('dashboard.verifications.nothingCouldBeRead')}
            {card && card.conflicts.length > 0 && (
              <span className="block text-warning">
                {t('dashboard.verifications.disagreesOn', { fields: card.conflicts.join(', ') })}
              </span>
            )}
          </dd>
          <dt className="opacity-65">{t('dashboard.verifications.faceMatchLiveness')}</dt>
          <dd>
            {score(attempt.faceMatchScore)} / {score(attempt.liveScore)}
          </dd>
          <dt className="opacity-65">{t('dashboard.verifications.reasons')}</dt>
          <dd>{attempt.reasons.join(', ') || '–'}</dd>
          <dt className="opacity-65">{t('dashboard.verifications.actionsAsked')}</dt>
          <dd>{item.actions.join(', ') || '–'}</dd>
        </dl>
      )}

      {!attempt ? null : item.photos.length > 0 ? (
        <section
          aria-label={t('dashboard.verifications.photos')}
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
        >
          {item.photos.map((name) => (
            <Photo key={name} organizationId={item.organizationId} name={name} />
          ))}
        </section>
      ) : (
        <p className="text-sm opacity-70">{t('dashboard.verifications.photosDeleted')}</p>
      )}
      {item.photosExpireAt && (
        <p className="-mt-3 text-xs opacity-60">
          {t('dashboard.verifications.photosExpire', {
            when: formatDistanceToNow(new Date(item.photosExpireAt), {
              addSuffix: true,
              locale: dateFnsLocale(),
            }),
          })}
        </p>
      )}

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
            disabled={!reason.trim() || decide.isPending}
            onClick={() => decide.mutate(true)}
          >
            {t('dashboard.verifications.approve')}
          </Button>
        </div>
      </section>
    </article>
  );
}

/** Fetches a review file as a Blob URL, only when asked: each read is audited. */
function useReviewFile(path: string) {
  const { apiBaseUrl, getAccessToken } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  async function load() {
    setState('loading');
    try {
      const credentials = consoleCredentials(getAccessToken());
      const base = (apiBaseUrl.trim() || window.location.origin).replace(/\/+$/, '');
      const response = await fetch(`${base}${path}`, {
        cache: 'no-store',
        credentials: credentials.credentials,
        headers: credentials.headers,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setUrl(URL.createObjectURL(await response.blob()));
      setState('idle');
    } catch {
      setState('error');
    }
  }
  return { url, state, load };
}

/** A company's certificate: a PDF in a frame, or a photo. */
function CertificateFile({
  organizationId,
  mimetype,
}: {
  organizationId: string;
  mimetype: string;
}) {
  const { url, state, load } = useReviewFile(
    `/v1/platform/verifications/${encodeURIComponent(organizationId)}/certificate`,
  );
  if (url)
    return (
      <div className="grid gap-2">
        {mimetype === 'application/pdf' ? (
          <iframe
            src={url}
            title={t('dashboard.verifications.certificate')}
            className="h-[70vh] w-full rounded-field border border-base-300 bg-base-100"
          />
        ) : (
          <img
            src={url}
            alt={t('dashboard.verifications.certificate')}
            className="max-h-[70vh] w-full rounded-field border border-base-300 object-contain"
          />
        )}
        <a href={url} target="_blank" rel="noreferrer" className="link text-xs">
          {t('dashboard.verifications.openInNewTab')}
        </a>
      </div>
    );
  return (
    <div>
      <button
        type="button"
        className="btn btn-sm"
        disabled={state === 'loading'}
        onClick={() => void load()}
      >
        {state === 'error'
          ? t('dashboard.verifications.couldNotLoadRetry')
          : state === 'loading'
            ? t('dashboard.verifications.loadingPhoto')
            : t('dashboard.verifications.showCertificate')}
      </button>
    </div>
  );
}

/** One photo, fetched only when the System Admin asks for it: each read is audited. */
function Photo({ organizationId, name }: { organizationId: string; name: string }) {
  const { url, state, load } = useReviewFile(
    `/v1/platform/verifications/${encodeURIComponent(organizationId)}/photos/${encodeURIComponent(name)}`,
  );

  return (
    <figure className="grid gap-1">
      <div className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-field border border-base-300 bg-base-200/60">
        {url ? (
          <img src={url} alt={PHOTO_LABEL(name)} className="size-full object-contain" />
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={state === 'loading'}
            onClick={() => void load()}
          >
            {state === 'error'
              ? t('dashboard.verifications.couldNotLoadRetry')
              : state === 'loading'
                ? t('dashboard.verifications.loadingPhoto')
                : t('dashboard.verifications.showPhoto')}
          </button>
        )}
      </div>
      <figcaption className="text-xs opacity-65">{PHOTO_LABEL(name)}</figcaption>
    </figure>
  );
}

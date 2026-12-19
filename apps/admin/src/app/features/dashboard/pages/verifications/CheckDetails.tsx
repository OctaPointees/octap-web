import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { consoleCredentials, useAuth } from '@octap/shared/authentication';
import type { PlatformVerification } from '@octap/internal-sdk';
import { dateFnsLocale, t } from '@octap/shared/i18n';
import { ReasonList } from './ReasonList';

/** Publishes each company's legal representative, free. */
const BUSINESS_REGISTER = 'dangkykinhdoanh.gov.vn';

const PHOTO_LABEL = (name: string) =>
  name === 'front'
    ? t('dashboard.verifications.cccdFront')
    : name === 'back'
      ? t('dashboard.verifications.cccdBack')
      : t('dashboard.verifications.cameraN', { n: Number(name.replace('frame-', '')) + 1 });

const score = (value: number | null) => (value === null ? '–' : value.toFixed(2));

/**
 * What an identity check found, as Identity checks and a request's review show it: a company's
 * certificate (eKYB) and its file, what the eKYC service read from the CCCD against what is on file,
 * the scores and reasons, and the photos while they are kept. Files load only when asked, each read
 * audited.
 */
export function CheckDetails({ item }: { item: PlatformVerification }) {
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
    <>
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
          {item.certificate.fileDeletedAt ? (
            <p className="opacity-70">
              {t('dashboard.verifications.certificateFileDeleted', {
                when: formatDistanceToNow(new Date(item.certificate.fileDeletedAt), {
                  addSuffix: true,
                  locale: dateFnsLocale(),
                }),
              })}
            </p>
          ) : (
            <>
              <p>
                {t('dashboard.verifications.checkTheRegister')}{' '}
                <a
                  className="link"
                  href={`https://${BUSINESS_REGISTER}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {BUSINESS_REGISTER}
                </a>
              </p>
              <DocumentFile
                path={`/v1/platform/verifications/${encodeURIComponent(item.organizationId)}/certificate`}
                label={t('dashboard.verifications.certificate')}
                show={t('dashboard.verifications.showCertificate')}
              />
              {item.certificate.fileExpiresAt && (
                <p className="text-xs opacity-60">
                  {t('dashboard.verifications.certificateFileExpires', {
                    when: formatDistanceToNow(new Date(item.certificate.fileExpiresAt), {
                      addSuffix: true,
                      locale: dateFnsLocale(),
                    }),
                  })}
                </p>
              )}
            </>
          )}
        </section>
      )}

      {item.certificate?.authorization && (
        <Authorization
          organizationId={item.organizationId}
          authorization={item.certificate.authorization}
          filesDeleted={!!item.certificate.fileDeletedAt}
        />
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
          <dd>
            <ReasonList reasons={attempt.reasons} />
          </dd>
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
            <Photo
              key={name}
              path={`/v1/platform/verifications/${encodeURIComponent(item.organizationId)}/photos/${encodeURIComponent(name)}`}
              label={PHOTO_LABEL(name)}
            />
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
    </>
  );
}

/**
 * The authorization letter an Owner who is not the legal representative sent, with the
 * representative's CCCD, and what to check before approving.
 */
function Authorization({
  organizationId,
  authorization,
  filesDeleted,
}: {
  organizationId: string;
  authorization: { signedOn: string; expiresOn: string };
  filesDeleted: boolean;
}) {
  const base = `/v1/platform/verifications/${encodeURIComponent(organizationId)}/authorization`;
  return (
    <section className="grid gap-3 rounded-box border border-warning/40 bg-warning/5 p-4 text-sm">
      <h3 className="font-semibold">{t('dashboard.verifications.authorization.title')}</h3>
      <p>{t('dashboard.verifications.authorization.dates', authorization)}</p>
      <div>
        <p className="font-medium">{t('dashboard.verifications.authorization.check')}</p>
        <ol className="ml-5 list-decimal opacity-80">
          {(['signer', 'names', 'scope', 'dated', 'seal', 'consent'] as const).map((key) => (
            <li key={key}>{t(`dashboard.verifications.authorization.checklist.${key}`)}</li>
          ))}
        </ol>
      </div>
      {filesDeleted ? (
        <p className="opacity-70">{t('dashboard.verifications.authorization.filesDeleted')}</p>
      ) : (
        <>
          <DocumentFile
            path={base}
            label={t('dashboard.verifications.authorization.letter')}
            show={t('dashboard.verifications.authorization.showLetter')}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {(['front', 'back'] as const).map((side) => (
              <Photo
                key={side}
                path={`${base}/representative/${side}`}
                label={t(`dashboard.verifications.authorization.representative.${side}`)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/** Fetches a review file as a Blob URL, only when asked: each read is audited. */
function useReviewFile(path: string) {
  const { apiBaseUrl, getAccessToken } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  const [mimetype, setMimetype] = useState<string | null>(null);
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
      const blob = await response.blob();
      setMimetype(blob.type);
      setUrl(URL.createObjectURL(blob));
      setState('idle');
    } catch {
      setState('error');
    }
  }
  return { url, mimetype, state, load };
}

/** A review document (the certificate, an authorization letter): a PDF in a frame, or a photo. */
function DocumentFile({ path, label, show }: { path: string; label: string; show: string }) {
  const { url, mimetype, state, load } = useReviewFile(path);
  if (url)
    return (
      <div className="grid gap-2">
        {mimetype === 'application/pdf' ? (
          <iframe
            src={url}
            title={label}
            className="h-[70vh] w-full rounded-field border border-base-300 bg-base-100"
          />
        ) : (
          <img
            src={url}
            alt={label}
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
            : show}
      </button>
    </div>
  );
}

/** One photo, fetched only when the System Admin asks for it: each read is audited. */
function Photo({ path, label }: { path: string; label: string }) {
  const { url, state, load } = useReviewFile(path);

  return (
    <figure className="grid gap-1">
      <div className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-field border border-base-300 bg-base-200/60">
        {url ? (
          <img src={url} alt={label} className="size-full object-contain" />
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
      <figcaption className="text-xs opacity-65">{label}</figcaption>
    </figure>
  );
}

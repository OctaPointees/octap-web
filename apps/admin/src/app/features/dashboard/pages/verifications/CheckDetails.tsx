import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { consoleCredentials, unwrap, useAuth } from '@octap/shared/authentication';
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
 * What an identity check found, as Identity checks and a request's review show it: an authorized
 * person's papers (the letter, the representative's CCCD, who sent them), a company's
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
      {item.authorization && <AuthorizationPapers item={item} />}
      {item.certificate && (
        <section
          id="evidence-certificate"
          className="grid scroll-mt-24 gap-2 rounded-box border border-primary/30 bg-primary/5 p-4 text-sm"
        >
          <h3 className="font-semibold">{t('dashboard.verifications.certificate')}</h3>
          <p>
            {t('dashboard.verifications.certificateSays', {
              taxId: item.certificate.taxId,
              name: item.certificate.representativeName,
              last4: item.certificate.nationalIdLast4,
            })}
          </p>
          <p className="opacity-70">
            {item.authorization
              ? t('dashboard.verifications.papers.certificateCheck')
              : item.certificate.status === 'PENDING'
                ? t('dashboard.verifications.certificatePending')
                : attempt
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

      <dl className="grid gap-x-6 gap-y-2 rounded-box border border-base-300 p-4 text-sm sm:grid-cols-[12rem_1fr]">
        <dt className="opacity-65">{t('dashboard.verifications.registeredAs')}</dt>
        <dd>{expected}</dd>
        <dt className="opacity-65">{t('dashboard.verifications.cccdOnFile')}</dt>
        <dd>
          {item.nationalIdLast4 ? (
            <NationalId organizationId={item.organizationId} last4={item.nationalIdLast4} />
          ) : (
            t('dashboard.verifications.none')
          )}
        </dd>
      </dl>
      {attempt && (
        <dl className="grid gap-x-6 gap-y-2 rounded-box border border-base-300 p-4 text-sm sm:grid-cols-[12rem_1fr]">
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

      {item.photos.length > 0 ? (
        <section
          id="evidence-photos"
          aria-label={t('dashboard.verifications.photos')}
          className="grid scroll-mt-24 gap-3 sm:grid-cols-2 xl:grid-cols-3"
        >
          {item.photos.map((name) => (
            <Photo
              key={name}
              path={`/v1/platform/verifications/${encodeURIComponent(item.organizationId)}/photos/${encodeURIComponent(name)}`}
              label={PHOTO_LABEL(name)}
            />
          ))}
        </section>
      ) : attempt ? (
        <p className="text-sm opacity-70">{t('dashboard.verifications.photosDeleted')}</p>
      ) : null}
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
 * The CCCD on file: its last 4 digits, and the full number only when the System Admin asks for it
 * (`GET /v1/platform/verifications/:id/national-id`). Each reveal is in the organization's audit log.
 */
function NationalId({ organizationId, last4 }: { organizationId: string; last4: string }) {
  const { api } = useAuth();
  const [full, setFull] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  async function reveal() {
    setState('loading');
    try {
      setFull((await unwrap(api.platform.nationalId({ organizationId }))).nationalId);
      setState('idle');
    } catch {
      setState('error');
    }
  }
  if (full)
    return (
      <span className="font-mono">
        {full}{' '}
        <button type="button" className="btn btn-ghost btn-xs" onClick={() => setFull(null)}>
          {t('dashboard.verifications.hideNationalId')}
        </button>
      </span>
    );
  return (
    <span>
      <span className="font-mono">••••••••{last4}</span>{' '}
      <button
        type="button"
        className="btn btn-ghost btn-xs"
        disabled={state === 'loading'}
        onClick={() => void reveal()}
      >
        {state === 'error'
          ? t('dashboard.verifications.couldNotLoadRetry')
          : t('dashboard.verifications.showNationalId')}
      </button>
      <span className="block text-xs opacity-60">
        {t('dashboard.verifications.nationalIdAudited')}
      </span>
    </span>
  );
}

const PAPER_LABEL: Record<string, string> = {
  letter: 'dashboard.verifications.papers.letter',
  'representative-front': 'dashboard.verifications.papers.representativeFront',
  'representative-back': 'dashboard.verifications.papers.representativeBack',
};

/**
 * Papers from someone a legal representative authorized: who sent them (their identity proven by
 * eKYC), the representative they typed, what OCR read from the certificate to compare, and each
 * paper, loaded only when asked (each read audited).
 */
function AuthorizationPapers({ item }: { item: PlatformVerification }) {
  const papers = item.authorization!;
  const read = papers.certificateRead;
  const sender = papers.authorizedPerson;
  return (
    <section
      id="evidence-letter"
      className="grid scroll-mt-24 gap-3 rounded-box border border-warning/40 bg-warning/5 p-4 text-sm"
    >
      <h3 className="font-semibold">{t('dashboard.verifications.papers.title')}</h3>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[12rem_1fr]">
        <dt className="opacity-65">{t('dashboard.verifications.papers.sentBy')}</dt>
        <dd>
          {[sender.fullName ?? '–', sender.nationalIdLast4 && `••••••••${sender.nationalIdLast4}`]
            .filter(Boolean)
            .join(' · ')}
          <span className="block text-xs opacity-65">
            {t('dashboard.verifications.papers.sentByHint')}
          </span>
        </dd>
        <dt className="opacity-65">{t('dashboard.verifications.papers.representative')}</dt>
        <dd>
          {papers.representativeName} · ••••••••{papers.representativeNationalIdLast4}
        </dd>
        {/* Papers sent before 2026-12-21 were read by OCR; newer ones are compared by eye. */}
        {read && (
          <>
            <dt className="opacity-65">{t('dashboard.verifications.papers.ocr')}</dt>
            <dd>
              {[read.companyName, read.taxId].filter(Boolean).join(' · ') || '–'}
              <ul className="ml-5 list-disc">
                {read.representatives.map((person, index) => (
                  <li key={index}>
                    {person.fullName}
                    {person.nationalIdLast4 && ` · ••••••••${person.nationalIdLast4}`}
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
        <dt className="opacity-65">{t('dashboard.verifications.papers.sent')}</dt>
        <dd>
          {formatDistanceToNow(new Date(papers.sentAt), {
            addSuffix: true,
            locale: dateFnsLocale(),
          })}
          {papers.status === 'REJECTED' && papers.reason && (
            <span className="block text-error">
              {t('dashboard.verifications.papers.sentBack', { reason: papers.reason })}
            </span>
          )}
        </dd>
      </dl>
      {papers.filesDeletedAt ? (
        <p className="opacity-70">
          {t('dashboard.verifications.papers.filesDeleted', {
            when: formatDistanceToNow(new Date(papers.filesDeletedAt), {
              addSuffix: true,
              locale: dateFnsLocale(),
            }),
          })}
        </p>
      ) : (
        <div className="grid gap-3">
          {papers.files.map((file) => (
            <div key={file.name} className="grid gap-1">
              <p className="font-medium">{t(PAPER_LABEL[file.name] ?? file.name)}</p>
              <DocumentFile
                path={`/v1/platform/verifications/${encodeURIComponent(item.organizationId)}/papers/${encodeURIComponent(file.name)}`}
                label={t(PAPER_LABEL[file.name] ?? file.name)}
                show={t('dashboard.verifications.papers.show')}
              />
            </div>
          ))}
        </div>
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

/** A review document (the certificate, an authorization paper): a PDF in a frame, or a photo. */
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

const PHOTO_BOX =
  'flex aspect-4/3 w-full items-center justify-center overflow-hidden rounded-field border border-base-300 bg-base-200/60';

/** One photo, fetched only when the System Admin asks for it: each read is audited. */
function Photo({ path, label }: { path: string; label: string }) {
  const { url, state, load } = useReviewFile(path);

  return (
    <figure className="grid gap-1">
      {url ? (
        <div className={PHOTO_BOX}>
          <img src={url} alt={label} className="size-full object-contain" />
        </div>
      ) : (
        // The whole box loads the photo, not only the words in its middle.
        <button
          type="button"
          className={`${PHOTO_BOX} group cursor-pointer text-sm font-medium transition-colors hover:border-primary hover:bg-base-200 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-wait`}
          disabled={state === 'loading'}
          onClick={() => void load()}
          aria-label={`${t('dashboard.verifications.showPhoto')}: ${label}`}
        >
          <span className="opacity-70 group-hover:text-primary group-hover:opacity-100">
            {state === 'error'
              ? t('dashboard.verifications.couldNotLoadRetry')
              : state === 'loading'
                ? t('dashboard.verifications.loadingPhoto')
                : t('dashboard.verifications.showPhoto')}
          </span>
        </button>
      )}
      <figcaption className="text-xs opacity-65">{label}</figcaption>
    </figure>
  );
}

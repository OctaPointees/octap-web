import { useState, type FormEvent } from 'react';
import { FileText } from 'phosphor-react';
import { useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { useConsents } from '../hooks/useConsents';
import { ConsentCheck } from './IdentityConsents';
import { PhotoInput } from './PhotoInput';
import {
  AUTHORIZATION_LETTER_MAX_AGE_DAYS,
  CERTIFICATE_TYPES,
  latestExpiry,
  MAX_CERTIFICATE_BYTES,
  uploadCertificate,
  type OrganizationVerification,
} from '../data/verification';

const field = 'flex flex-col gap-1.5 text-sm font-medium';
const input = 'input w-full font-normal';

/**
 * A day as `YYYY-MM-DD`, `offset` days from today, in Vietnam time (Asia/Ho_Chi_Minh), as Core
 * counts the letter's dates: someone abroad near midnight sees the same limits Core applies.
 */
const day = (offset = 0) =>
  new Date(Date.now() + offset * 86_400_000).toLocaleDateString('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
  });

/**
 * A company's first verification step: its business registration certificate (Giấy chứng nhận đăng ký
 * doanh nghiệp), and what it says, typed. eKYC then checks the card against the legal representative
 * it names, and OctaP confirms the certificate. A person verified already goes straight to OctaP.
 * A person who is not the legal representative adds an authorization letter the representative
 * signed, with photos of the representative's CCCD; their own CCCD and face are checked next.
 */
export function CertificateStep({
  organizationId,
  representative,
  authorizedFirst = false,
  onDone,
  onCancel,
}: {
  organizationId: string;
  /** The name to start from: the person's verified name, or the one on file. */
  representative: string | null;
  /** Start with "I'm not the legal representative" chosen: the last try's card was not theirs. */
  authorizedFirst?: boolean;
  onDone: (state: OrganizationVerification) => void;
  /** Shown when there is a certificate already: keep it instead. */
  onCancel?: () => void;
}) {
  const { apiBaseUrl, getAccessToken } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [taxId, setTaxId] = useState('');
  const [notRepresentative, setNotRepresentative] = useState(authorizedFirst);
  const [representativeName, setRepresentativeName] = useState(
    authorizedFirst ? '' : (representative ?? ''),
  );
  const [letter, setLetter] = useState<File | null>(null);
  const [representativeFront, setRepresentativeFront] = useState<File | null>(null);
  const [representativeBack, setRepresentativeBack] = useState<File | null>(null);
  const [signedOn, setSignedOn] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const saveConsents = useConsents(organizationId);

  const tooLarge = !!file && file.size > MAX_CERTIFICATE_BYTES;
  const letterTooLarge = !!letter && letter.size > MAX_CERTIFICATE_BYTES;
  const today = day();
  const oldestSigning = day(-AUTHORIZATION_LETTER_MAX_AGE_DAYS);
  // A letter counts at most 12 months from signing, one with no end date too.
  const lastExpiry = latestExpiry(signedOn);
  const authorizationReady =
    !notRepresentative ||
    (!!letter &&
      !letterTooLarge &&
      !!representativeFront &&
      !!representativeBack &&
      signedOn >= oldestSigning &&
      signedOn <= today &&
      expiresOn > today &&
      expiresOn <= lastExpiry);
  const ready =
    !!file &&
    !tooLarge &&
    authorizationReady &&
    taxId.trim().length >= 3 &&
    representativeName.trim().length >= 2 &&
    nationalId.length === 12 &&
    agreed;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !ready) return;
    setBusy(true);
    try {
      await saveConsents({ CERTIFICATE: true });
      const state = await uploadCertificate({
        apiBaseUrl,
        token: getAccessToken(),
        organizationId,
        certificate: {
          file,
          taxId: taxId.trim(),
          representativeName: representativeName.trim(),
          nationalId,
          ...(notRepresentative && letter && representativeFront && representativeBack
            ? {
                authorization: {
                  letter,
                  representativeFront,
                  representativeBack,
                  signedOn,
                  expiresOn,
                },
              }
            : {}),
        },
      });
      onDone(state);
    } catch (cause) {
      notify.error(cause, t('organization.certificateStep.theCertificateCouldNotBeSent'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void send(event)}
      className="grid gap-4 rounded-box border border-base-300 p-5"
    >
      <h2 className="flex items-center gap-2 font-semibold">
        <FileText size={18} /> {t('organization.certificateStep.title')}
      </h2>
      <p className="text-sm opacity-80">{t('organization.certificateStep.why')}</p>
      <fieldset disabled={busy} className="grid gap-4">
        <label className={field}>
          {t('organization.certificateStep.file')}
          <input
            className="file-input w-full font-normal"
            type="file"
            accept={CERTIFICATE_TYPES}
            required
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          <span className={tooLarge ? 'text-xs text-error' : 'text-xs font-normal opacity-60'}>
            {tooLarge
              ? t('organization.certificateStep.theFileIsTooLarge')
              : t('organization.certificateStep.fileHint')}
          </span>
        </label>
        <p className="text-sm opacity-70">{t('organization.certificateStep.typeAsPrinted')}</p>
        <label className={field}>
          {t('organization.certificateStep.taxId')}
          <input
            className={input}
            name="taxId"
            required
            maxLength={32}
            autoComplete="off"
            value={taxId}
            onChange={(event) => setTaxId(event.target.value)}
          />
        </label>
        <label className={field}>
          {t('organization.certificateStep.representativeName')}
          <input
            className={input}
            name="representativeName"
            required
            minLength={2}
            maxLength={160}
            autoComplete="off"
            value={representativeName}
            onChange={(event) => setRepresentativeName(event.target.value)}
          />
        </label>
        <label className={field}>
          {t('organization.certificateStep.representativeCccd')}
          <input
            className={`${input} max-w-xs`}
            name="nationalId"
            inputMode="numeric"
            pattern="[0-9]{12}"
            maxLength={12}
            required
            autoComplete="off"
            value={nationalId}
            onChange={(event) => setNationalId(event.target.value.replace(/\D/g, ''))}
          />
        </label>
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="checkbox checkbox-sm mt-0.5"
            checked={notRepresentative}
            onChange={(event) => setNotRepresentative(event.target.checked)}
          />
          <span>{t('organization.certificateStep.notTheRepresentative')}</span>
        </label>
        {notRepresentative ? (
          <div className="grid gap-4 rounded-box bg-base-200 p-4">
            <p className="text-sm opacity-80">{t('organization.authorizationStep.why')}</p>
            <p className="text-sm">
              <a
                className="link"
                href="/templates/octap-giay-uy-quyen-letter-of-authorization.docx"
                download
              >
                {t('organization.authorizationStep.downloadTemplate')}
              </a>{' '}
              <span className="opacity-70">{t('organization.authorizationStep.templateHint')}</span>
            </p>
            <label className={field}>
              {t('organization.authorizationStep.letter')}
              <input
                className="file-input w-full font-normal"
                type="file"
                accept={CERTIFICATE_TYPES}
                required
                onChange={(event) => setLetter(event.target.files?.[0] ?? null)}
              />
              <span
                className={letterTooLarge ? 'text-xs text-error' : 'text-xs font-normal opacity-60'}
              >
                {letterTooLarge
                  ? t('organization.certificateStep.theFileIsTooLarge')
                  : t('organization.authorizationStep.letterHint')}
              </span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={field}>
                {t('organization.authorizationStep.signedOn')}
                <input
                  className={input}
                  type="date"
                  required
                  min={oldestSigning}
                  max={today}
                  value={signedOn}
                  onChange={(event) => setSignedOn(event.target.value)}
                />
              </label>
              <label className={field}>
                {t('organization.authorizationStep.expiresOn')}
                <input
                  className={input}
                  type="date"
                  required
                  min={day(1)}
                  max={lastExpiry || undefined}
                  value={expiresOn}
                  onChange={(event) => setExpiresOn(event.target.value)}
                />
              </label>
            </div>
            <p className="text-xs opacity-60">{t('organization.authorizationStep.datesHint')}</p>
            <p className="text-sm font-medium">
              {t('organization.authorizationStep.representativeCccd')}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <PhotoInput
                label={t('organization.verificationPage.front')}
                file={representativeFront}
                onChange={setRepresentativeFront}
              />
              <PhotoInput
                label={t('organization.verificationPage.back')}
                file={representativeBack}
                onChange={setRepresentativeBack}
              />
            </div>
          </div>
        ) : (
          <p className="text-sm opacity-70">
            {t('organization.certificateStep.onlyTheRepresentative')}
          </p>
        )}
        <ConsentCheck purpose="CERTIFICATE" checked={agreed} onChange={setAgreed} />
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="btn-primary" loading={busy} disabled={!ready}>
          {t('organization.certificateStep.send')}
        </Button>
        {onCancel && (
          <Button type="button" className="btn-ghost" disabled={busy} onClick={onCancel}>
            {t('organization.certificateStep.keepTheOneSent')}
          </Button>
        )}
      </div>
    </form>
  );
}

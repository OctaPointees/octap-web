import { useState, type FormEvent } from 'react';
import { FileText } from 'phosphor-react';
import { useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { useConsents } from '../hooks/useConsents';
import { ConsentCheck } from './IdentityConsents';
import {
  CERTIFICATE_TYPES,
  MAX_CERTIFICATE_BYTES,
  uploadCertificate,
  type OrganizationVerification,
} from '../data/verification';

const field = 'flex flex-col gap-1.5 text-sm font-medium';
const input = 'input w-full font-normal';

/**
 * A company's first verification step: its business registration certificate (Giấy chứng nhận đăng ký
 * doanh nghiệp), and what it says, typed. eKYC then checks the card against the legal representative
 * it names, and OctaP confirms the certificate. A person verified already goes straight to OctaP.
 */
export function CertificateStep({
  organizationId,
  representative,
  onDone,
  onCancel,
}: {
  organizationId: string;
  /** The name to start from: the person's verified name, or the one on file. */
  representative: string | null;
  onDone: (state: OrganizationVerification) => void;
  /** Shown when there is a certificate already: keep it instead. */
  onCancel?: () => void;
}) {
  const { apiBaseUrl, getAccessToken } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [taxId, setTaxId] = useState('');
  const [representativeName, setRepresentativeName] = useState(representative ?? '');
  const [nationalId, setNationalId] = useState('');
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const saveConsents = useConsents(organizationId);

  const tooLarge = !!file && file.size > MAX_CERTIFICATE_BYTES;
  const ready =
    !!file &&
    !tooLarge &&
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
        <p className="text-sm opacity-70">
          {t('organization.certificateStep.onlyTheRepresentative')}
        </p>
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

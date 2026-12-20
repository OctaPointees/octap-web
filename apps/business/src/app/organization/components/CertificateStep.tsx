import { useState, type FormEvent } from 'react';
import { FileText, WarningCircle } from 'phosphor-react';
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

/**
 * A company's second verification step, once eKYC proved who the person is. They say whether they
 * are its legal representative or one authorized them. A legal representative attaches the business
 * registration certificate (Giấy chứng nhận đăng ký doanh nghiệp): OctaP keeps it unread (no OCR) for
 * a System Admin, who checks it with the person's eKYC; it uses no try. Someone authorized uploads
 * the authorization papers instead (`onAuthorized`).
 */
export function CertificateStep({
  organizationId,
  name,
  sentBack,
  onDone,
  onAuthorized,
}: {
  organizationId: string;
  /** The person's verified name, which the certificate must list. */
  name: string | null;
  /** Why a System Admin sent the last certificate back, or null. */
  sentBack: string | null;
  onDone: (state: OrganizationVerification) => void;
  /** The person is not a legal representative, but one authorized them. */
  onAuthorized: () => void;
}) {
  const { apiBaseUrl, getAccessToken } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const saveConsents = useConsents(organizationId);

  const tooLarge = !!file && file.size > MAX_CERTIFICATE_BYTES;
  const ready = !!file && !tooLarge && agreed;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !ready) return;
    setBusy(true);
    try {
      await saveConsents({ CERTIFICATE: true });
      onDone(
        await uploadCertificate({ apiBaseUrl, token: getAccessToken(), organizationId, file }),
      );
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
      {sentBack && (
        <div role="alert" className="alert alert-error items-start text-sm">
          <WarningCircle size={20} />
          <div>
            <p className="font-medium">{t('organization.certificateStep.sentBack')}</p>
            <p className="mt-1">
              {t('organization.verificationPage.reason', { reason: sentBack })}
            </p>
          </div>
        </div>
      )}
      <fieldset disabled={busy} className="grid gap-2 text-sm">
        <legend className="mb-1 font-medium">{t('organization.certificateStep.whoAreYou')}</legend>
        <label className="flex cursor-pointer items-start gap-3">
          <input type="radio" className="radio radio-sm mt-0.5" name="role" checked readOnly />
          <span>
            {t('organization.certificateStep.iAmTheRepresentative', {
              name: name ?? t('organization.certificateStep.you'),
            })}
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="radio"
            className="radio radio-sm mt-0.5"
            name="role"
            checked={false}
            onChange={onAuthorized}
          />
          <span>{t('organization.certificateStep.iAmAuthorized')}</span>
        </label>
      </fieldset>
      <p className="text-sm opacity-80">{t('organization.certificateStep.why')}</p>
      <fieldset disabled={busy} className="grid gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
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
        <ConsentCheck purpose="CERTIFICATE" checked={agreed} onChange={setAgreed} />
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" className="btn-primary" loading={busy} disabled={!ready}>
          {t('organization.certificateStep.send')}
        </Button>
      </div>
    </form>
  );
}

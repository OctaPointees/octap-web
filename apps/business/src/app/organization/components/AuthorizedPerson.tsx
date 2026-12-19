import { useState, type FormEvent } from 'react';
import { UserSwitch, WarningCircle } from 'phosphor-react';
import { useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { currentLanguage, t } from '@octap/shared/i18n';
import { authorizedPersonGuide } from '@/components/layout/docs';
import { DocsLink } from '@/components/shared/DocsLink';
import { useConsents } from '../hooks/useConsents';
import { ConsentCheck } from './IdentityConsents';
import {
  CERTIFICATE_TYPES,
  MAX_CERTIFICATE_BYTES,
  sendAuthorizationPapers,
  type OrganizationVerification,
} from '../data/verification';

const PAPERS = ['certificate', 'letter', 'representativeFront', 'representativeBack'] as const;
type Paper = (typeof PAPERS)[number];

/**
 * For someone a company's legal representative authorized: OctaP verifies a company automatically
 * only for a legal representative its certificate names, so they upload the papers here (the
 * certificate, the letter the representative signed, both sides of the representative's CCCD) and
 * type the representative's name and CCCD. A System Admin checks the signature and the seal by hand,
 * then verifies the company or sends the papers back with a reason. The person's own identity is
 * verified first (eKYC), since the letter must name them. Sending uses no try.
 */
export function AuthorizedPerson({
  organizationId,
  state,
  onSent,
  onBack,
}: {
  organizationId: string;
  state: OrganizationVerification;
  onSent: (state: OrganizationVerification) => void;
  onBack: () => void;
}) {
  const { apiBaseUrl, getAccessToken } = useAuth();
  const saveConsents = useConsents(organizationId);
  const [files, setFiles] = useState<Partial<Record<Paper, File>>>({});
  const [name, setName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const rejected = state.authorization?.status === 'REJECTED' ? state.authorization : null;

  const tooLarge = PAPERS.filter((paper) => (files[paper]?.size ?? 0) > MAX_CERTIFICATE_BYTES);
  const ready =
    PAPERS.every((paper) => files[paper]) &&
    tooLarge.length === 0 &&
    name.trim().length >= 2 &&
    nationalId.length === 12 &&
    agreed;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { certificate, letter, representativeFront, representativeBack } = files;
    if (!ready || !certificate || !letter || !representativeFront || !representativeBack) return;
    setBusy(true);
    try {
      await saveConsents({ CERTIFICATE: true });
      onSent(
        await sendAuthorizationPapers({
          apiBaseUrl,
          token: getAccessToken(),
          organizationId,
          papers: {
            certificate,
            letter,
            representativeFront,
            representativeBack,
            representativeName: name,
            representativeNationalId: nationalId,
          },
        }),
      );
    } catch (cause) {
      notify.error(cause, t('organization.authorizedPerson.thePapersCouldNotBeSent'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void send(event)}
      className="grid gap-4 rounded-box border border-base-300 p-5 text-sm"
    >
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <UserSwitch size={20} /> {t('organization.authorizedPerson.title')}
      </h2>
      {rejected && (
        <div role="alert" className="alert alert-error items-start">
          <WarningCircle size={20} />
          <div>
            <p className="font-medium">{t('organization.authorizedPerson.sentBack')}</p>
            {rejected.reason && (
              <p className="mt-1">
                {t('organization.verificationPage.reason', { reason: rejected.reason })}
              </p>
            )}
            <p className="mt-1 text-xs opacity-80">
              {t('organization.authorizedPerson.sendAgain')}
            </p>
          </div>
        </div>
      )}
      <p className="opacity-80">{t('organization.authorizedPerson.why')}</p>
      <div>
        <DocsLink href={authorizedPersonGuide(currentLanguage())}>
          {t('organization.authorizedPerson.readTheGuide')}
        </DocsLink>
      </div>

      {!state.verifiedIdentity ? (
        <p className="rounded-box bg-base-200 p-4">
          {t('organization.authorizedPerson.verifyYourselfFirst')}
        </p>
      ) : (
        <fieldset disabled={busy} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {PAPERS.map((paper) => (
              <label key={paper} className="flex flex-col gap-1.5 font-medium">
                {t(`organization.authorizedPerson.files.${paper}`)}
                <input
                  className="file-input w-full font-normal"
                  type="file"
                  accept={CERTIFICATE_TYPES}
                  required
                  onChange={(event) =>
                    setFiles((current) => ({
                      ...current,
                      [paper]: event.target.files?.[0] ?? undefined,
                    }))
                  }
                />
                {tooLarge.includes(paper) && (
                  <span className="text-xs text-error">
                    {t('organization.authorizedPerson.aFileIsTooLarge')}
                  </span>
                )}
              </label>
            ))}
          </div>
          <p className="text-xs opacity-60">{t('organization.authorizedPerson.fileHint')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 font-medium">
              {t('organization.authorizedPerson.representativeName')}
              <input
                className="input w-full font-normal"
                autoComplete="off"
                maxLength={120}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1.5 font-medium">
              {t('organization.authorizedPerson.representativeCccd')}
              <input
                className="input w-full font-normal"
                inputMode="numeric"
                pattern="[0-9]{12}"
                maxLength={12}
                autoComplete="off"
                required
                value={nationalId}
                onChange={(event) => setNationalId(event.target.value.replace(/\D/g, ''))}
              />
            </label>
          </div>
          <ConsentCheck purpose="CERTIFICATE" checked={agreed} onChange={setAgreed} />
          <p className="opacity-70">{t('organization.authorizedPerson.whatHappensNext')}</p>
        </fieldset>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {state.verifiedIdentity && (
          <Button type="submit" className="btn-primary" loading={busy} disabled={!ready}>
            {t('organization.authorizedPerson.send')}
          </Button>
        )}
        <Button type="button" className="btn-ghost" disabled={busy} onClick={onBack}>
          {t('organization.authorizedPerson.back')}
        </Button>
      </div>
    </form>
  );
}

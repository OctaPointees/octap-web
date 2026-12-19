import { useState } from 'react';
import { Check, Copy, EnvelopeSimple, UserSwitch } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';

/** Each paper OctaP needs from someone a legal representative authorized, in order. */
const PAPERS = ['certificate', 'letter', 'representativeCccd'] as const;

/**
 * For someone a company's legal representative authorized: OctaP verifies a company automatically
 * only for a legal representative its certificate names, so they email the papers instead (the
 * certificate, the signed letter, the representative's CCCD) with the organization's ID, and a
 * System Admin checks the signature and the seal by hand. The person's own identity is verified
 * already (eKYC comes before the certificate), and the letter must name them.
 */
export function AuthorizedPerson({
  organizationId,
  email,
  onBack,
}: {
  organizationId: string;
  /** Where to send them (Core's `reviewEmail`), or null when it isn't set up. */
  email: string | null;
  onBack: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const subject = encodeURIComponent(
    t('organization.verificationPage.emailSubject', { id: organizationId }),
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(organizationId);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="grid gap-4 rounded-box border border-base-300 p-5 text-sm">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <UserSwitch size={20} /> {t('organization.authorizedPerson.title')}
      </h2>
      <p className="opacity-80">{t('organization.authorizedPerson.why')}</p>
      <div>
        <p className="font-medium">{t('organization.authorizedPerson.emailThese')}</p>
        <ol className="mt-1 ml-5 list-decimal">
          {PAPERS.map((paper) => (
            <li key={paper}>{t(`organization.authorizedPerson.papers.${paper}`)}</li>
          ))}
        </ol>
      </div>
      <p>
        <a
          className="link"
          href="/templates/octap-giay-uy-quyen-letter-of-authorization.docx"
          download
        >
          {t('organization.authorizedPerson.downloadTemplate')}
        </a>{' '}
        <span className="opacity-70">{t('organization.authorizedPerson.templateHint')}</span>
      </p>
      <div className="grid gap-2 rounded-box bg-base-200 p-4">
        <p className="font-medium">{t('organization.authorizedPerson.organizationId')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-field bg-base-100 px-2 py-1 font-mono text-xs break-all">
            {organizationId}
          </code>
          <Button type="button" className="btn-ghost btn-xs" onClick={() => void copy()}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied
              ? t('organization.authorizedPerson.copied')
              : t('organization.authorizedPerson.copy')}
          </Button>
        </div>
        {email ? (
          <a
            href={`mailto:${email}?subject=${subject}`}
            className="btn btn-primary btn-sm mt-1 w-fit"
          >
            <EnvelopeSimple size={16} /> {t('organization.authorizedPerson.emailTo', { email })}
          </a>
        ) : (
          <p className="opacity-70">{t('organization.authorizedPerson.noAddress')}</p>
        )}
      </div>
      <p className="opacity-70">{t('organization.authorizedPerson.whatHappensNext')}</p>
      <div>
        <Button type="button" className="btn-ghost btn-sm" onClick={onBack}>
          {t('organization.authorizedPerson.back')}
        </Button>
      </div>
    </section>
  );
}

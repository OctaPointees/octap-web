import { EnvelopeSimple, WarningOctagon } from 'phosphor-react';
import { t } from '@octap/shared/i18n';
import { fmtDateTime } from '@/utils/format';
import { useOrganization } from '../hooks/useOrganization';
import { suspensionNotice } from '../utils';

/**
 * OctaP scheduled a suspension of this organization: the date, OctaP's notice and whom to
 * write if it is a mistake, above every page until it takes effect or is cancelled. Never why: Core
 * keeps the reason to itself. Not dismissible, as the date matters to the whole team. The one next
 * step is writing to OctaP before the date, as the console closes with the suspension; the email
 * names the organization so OctaP finds it.
 */
export function SuspensionNoticeBanner() {
  const { membership } = useOrganization();
  const scheduled = membership.scheduledSuspension;
  if (!scheduled) return null;
  const notice = suspensionNotice(scheduled.notice);
  const subject = encodeURIComponent(
    t('organization.suspensionNotice.emailSubject', {
      name: membership.name,
      id: membership.organizationId,
    }),
  );
  return (
    <div role="alert" className="alert alert-soft alert-error mt-4 text-sm">
      <WarningOctagon size={20} aria-hidden />
      <div className="flex flex-col gap-1">
        <span className="font-medium">
          {t('organization.suspensionNotice.title', { date: fmtDateTime(scheduled.effectiveAt) })}
        </span>
        <span className="opacity-80">{t('organization.suspensionNotice.whatStops')}</span>
        <span className="opacity-80">{t('organization.suspensionNotice.customers')}</span>
        {notice && <span>{notice}</span>}
        <span className="opacity-80">
          {scheduled.contactEmail
            ? t('organization.suspensionNotice.contact', { email: scheduled.contactEmail })
            : t('organization.suspensionNotice.contactOctap')}
        </span>
      </div>
      {scheduled.contactEmail && (
        <a href={`mailto:${scheduled.contactEmail}?subject=${subject}`} className="btn btn-sm">
          <EnvelopeSimple size={16} aria-hidden />
          {t('organization.suspensionNotice.writeToOctap')}
        </a>
      )}
    </div>
  );
}

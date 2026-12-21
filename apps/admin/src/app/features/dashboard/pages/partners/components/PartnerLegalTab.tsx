import { format } from 'date-fns';
import { Link } from 'react-router';
import { dateFnsLocale, t } from '@octap/shared/i18n';
import { cn } from '@octap/shared/utils';
import { IdentityCheck } from '../../requests/components/IdentityCheck';
import { usePartnerApplications } from '../usePartnerDetails';
import { PriorRejectionMark } from '../../requests/components/PriorRejectionMark';

const STATUS_TONE: Record<string, string> = {
  PENDING: 'badge-warning',
  APPROVED: 'badge-success',
  REJECTED: 'badge-error',
  CANCELLED: 'badge-ghost',
};

/**
 * `/partners/:id/legal`: the organization's legal side in full, for a System Admin. The application
 * that created it (who sent it, when, how it ended, and a red mark when its CCCD or tax ID was on an
 * application rejected before), then its identity check: eKYC with the kept photos and the full CCCD on
 * request, and for a company the business registration certificate (eKYB) and any authorization
 * papers, every attempt and every decision. Files and the full CCCD load only when asked, each look
 * audited. Decisions stay in Requests and Identity checks.
 */
export function PartnerLegalTab({ organizationId }: { organizationId: string }) {
  const applications = usePartnerApplications(organizationId);
  return (
    <div className="flex flex-col gap-3">
      {applications.data && applications.data.length > 0 && (
        <section className="flex flex-col gap-2 rounded-box border border-base-300 p-3 text-sm">
          <h3 className="font-semibold">{t('partners.partnerLegalTab.application')}</h3>
          <ul className="flex flex-col gap-3">
            {applications.data.map((application) => {
              return (
                <li key={application.id} className="grid gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn('badge badge-soft badge-sm', STATUS_TONE[application.status])}
                    >
                      {t(`partners.partnerLegalTab.status.${application.status}`)}
                    </span>
                    <span>
                      {t('partners.partnerLegalTab.sentBy', {
                        who: application.applicantEmail,
                        when: format(new Date(application.createdAt), 'PPp', {
                          locale: dateFnsLocale(),
                        }),
                      })}
                    </span>
                    <PriorRejectionMark rejections={application.priorRejections} />
                    <Link to={`/requests/${application.id}`} className="link link-primary">
                      {t('partners.partnerLegalTab.open')}
                    </Link>
                  </div>
                  {application.reason && (
                    <p className="opacity-70">
                      {t('partners.partnerLegalTab.reason', { reason: application.reason })}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <IdentityCheck organizationId={organizationId} />
    </div>
  );
}

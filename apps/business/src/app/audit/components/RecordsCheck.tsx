import { ShieldCheck, WarningOctagon } from 'phosphor-react';
import type { ConsoleEvidenceListResponse } from '@octap/internal-sdk';
import { fmtDateTime, fmtRelative } from '@/utils/format';
import { t } from '@octap/shared/i18n';

/**
 * The page's answer first: OctaP checks every sealed day again once a day. All clear is one quiet
 * line; days changed after sealing are a red alert, since they need the Owner.
 */
export function RecordsCheck({
  page,
}: {
  page: Pick<ConsoleEvidenceListResponse, 'sealedThrough' | 'changedPeriodCount' | 'lastCheckedAt'>;
}) {
  if (page.changedPeriodCount > 0)
    return (
      <div role="alert" className="alert alert-error alert-soft items-start text-sm">
        <WarningOctagon size={20} weight="duotone" aria-hidden />
        <div>
          <p className="font-semibold">
            {t('audit.recordsCheck.daysChanged', { count: page.changedPeriodCount })}
          </p>
          <p className="opacity-80">{t('audit.recordsCheck.openTheRedDays')}</p>
        </div>
      </div>
    );

  const details = [
    page.sealedThrough
      ? t('audit.recordsCheck.sealedUpTo', { at: fmtDateTime(page.sealedThrough) })
      : t('audit.recordsCheck.nothingSealedYet'),
    page.lastCheckedAt &&
      t('audit.recordsCheck.lastChecked', { at: fmtRelative(page.lastCheckedAt) }),
  ].filter(Boolean);
  return (
    <p
      role="status"
      title={t('audit.recordsCheck.howItChecks')}
      className="flex flex-wrap items-center gap-x-2 text-sm"
    >
      <ShieldCheck size={16} weight="fill" className="text-success" aria-hidden />
      <span className="font-medium">{t('audit.recordsCheck.noChangesFound')}</span>
      {details.map((detail) => (
        <span key={detail} className="opacity-60">
          · {detail}
        </span>
      ))}
    </p>
  );
}

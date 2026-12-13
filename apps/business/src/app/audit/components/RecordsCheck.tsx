import { ShieldCheck, WarningOctagon } from 'phosphor-react';
import type { ConsoleEvidenceListResponse } from '@octap/internal-sdk';
import { fmtDateTime, fmtRelative } from '@/utils/format';
import { t } from '@octap/shared/i18n';

/**
 * The page's answer first: OctaP checks every sealed day again once a day, and says here whether
 * any of them no longer matches its seal.
 */
export function RecordsCheck({
  page,
}: {
  page: Pick<ConsoleEvidenceListResponse, 'sealedThrough' | 'changedPeriodCount' | 'lastCheckedAt'>;
}) {
  const changed = page.changedPeriodCount > 0;
  const Icon = changed ? WarningOctagon : ShieldCheck;
  return (
    <div
      role={changed ? 'alert' : 'status'}
      className={`alert alert-soft items-start text-sm ${changed ? 'alert-error' : 'alert-success'}`}
    >
      <Icon size={22} weight="duotone" aria-hidden />
      <div>
        <p className="font-semibold">
          {changed
            ? t('audit.recordsCheck.daysChanged', { count: page.changedPeriodCount })
            : t('audit.recordsCheck.noChangesFound')}
        </p>
        <p className="opacity-80">
          {changed
            ? t('audit.recordsCheck.openTheRedDays')
            : page.sealedThrough
              ? t('audit.recordsCheck.sealedUpTo', { at: fmtDateTime(page.sealedThrough) })
              : t('audit.recordsCheck.nothingSealedYet')}
          {page.lastCheckedAt &&
            ` ${t('audit.recordsCheck.lastChecked', { at: fmtRelative(page.lastCheckedAt) })}`}
        </p>
      </div>
    </div>
  );
}

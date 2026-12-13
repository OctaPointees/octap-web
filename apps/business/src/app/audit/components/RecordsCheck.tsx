import { ShieldCheck, WarningOctagon } from 'phosphor-react';
import type { ConsoleEvidenceListResponse } from '@octap/internal-sdk';
import { cn } from '@/utils/cn';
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
      className={cn(
        'flex items-start gap-3 rounded-box border p-4',
        changed ? 'border-error/40 bg-error/5' : 'border-success/30 bg-success/5',
      )}
    >
      <Icon
        size={24}
        weight="duotone"
        className={cn('shrink-0', changed ? 'text-error' : 'text-success')}
        aria-hidden
      />
      <div className="flex flex-col gap-0.5 text-sm">
        <p className="font-semibold">
          {changed
            ? t('audit.recordsCheck.daysChanged', { count: page.changedPeriodCount })
            : t('audit.recordsCheck.noChangesFound')}
        </p>
        <p className="opacity-70">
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

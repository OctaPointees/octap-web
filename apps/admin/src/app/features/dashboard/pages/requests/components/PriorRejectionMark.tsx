import { Link } from 'react-router';
import { Popover } from '@base-ui/react/popover';
import { WarningCircle } from 'phosphor-react';
import { format } from 'date-fns';
import { dateFnsLocale, t } from '@octap/shared/i18n';
import { cn } from '@octap/shared/utils';
import { requestsPath } from '../queue';

/** An earlier application with the same CCCD or tax ID that a System Admin rejected (Core). */
export interface PriorRejection {
  requestId: string;
  organizationName: string;
  rejectedAt: string | null;
  reason: string | null;
  matchedBy: Array<'NATIONAL_ID' | 'TAX_ID'>;
}

/** How many rejections the card lists; the rest are counted. */
const SHOWN = 3;

/**
 * A small red mark on an application whose CCCD or tax ID was on an application rejected before.
 * Nothing at all for a first application. Hovering or focusing it opens a card: what matched, and
 * each earlier rejection with its date, its reason and a link to open it.
 */
export function PriorRejectionMark({
  rejections,
  className,
}: {
  rejections: PriorRejection[] | undefined;
  className?: string;
}) {
  if (!rejections || rejections.length === 0) return null;
  const nationalId = rejections.some((item) => item.matchedBy.includes('NATIONAL_ID'));
  const taxId = rejections.some((item) => item.matchedBy.includes('TAX_ID'));
  const what =
    nationalId && taxId
      ? t('requests.priorRejection.byBoth')
      : nationalId
        ? t('requests.priorRejection.byNationalId')
        : t('requests.priorRejection.byTaxId');
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={150}
        className={cn(
          'inline-flex cursor-help items-center align-middle text-error focus-visible:outline-2',
          className,
        )}
        aria-label={t('requests.priorRejection.label', { count: rejections.length })}
      >
        <WarningCircle size={16} weight="fill" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} className="z-50">
          <Popover.Popup className="w-80 rounded-box border border-error/40 bg-base-100 p-3 text-sm shadow-lg">
            <Popover.Title className="flex items-center gap-1.5 font-semibold text-error">
              <WarningCircle size={16} weight="fill" aria-hidden />
              {t('requests.priorRejection.title')}
            </Popover.Title>
            <Popover.Description className="mt-1 opacity-80">
              {t('requests.priorRejection.summary', { what, count: rejections.length })}
            </Popover.Description>
            <ul className="mt-2 flex flex-col gap-2">
              {rejections.slice(0, SHOWN).map((item) => (
                <li key={item.requestId} className="rounded-field bg-base-200/60 p-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{item.organizationName}</span>
                    <Link
                      className="link link-primary shrink-0 text-xs"
                      to={requestsPath({ id: item.requestId, status: 'rejected' })}
                    >
                      {t('requests.priorRejection.open')}
                    </Link>
                  </div>
                  <div className="text-xs opacity-65">
                    {[
                      item.matchedBy
                        .map((key) => t(`requests.priorRejection.matched.${key}`))
                        .join(', '),
                      item.rejectedAt &&
                        t('requests.priorRejection.rejectedOn', {
                          date: format(new Date(item.rejectedAt), 'P', { locale: dateFnsLocale() }),
                        }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                  <div className="mt-0.5 text-xs">
                    {t('requests.priorRejection.reason', {
                      reason: item.reason || t('requests.priorRejection.noReason'),
                    })}
                  </div>
                </li>
              ))}
            </ul>
            {rejections.length > SHOWN && (
              <p className="mt-2 text-xs opacity-65">
                {t('requests.priorRejection.more', { count: rejections.length - SHOWN })}
              </p>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

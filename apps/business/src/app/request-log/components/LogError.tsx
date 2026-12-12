import { LockKey } from 'phosphor-react';
import { isForbidden, isNotFound } from '@octap/shared/request-log';
import { ErrorState } from '@/components/shared/Display';
import { t } from '@octap/shared/i18n';

/**
 * A read that failed: no access to this organization any more, a call past its 30 days, or
 * something else, with a retry.
 */
export function LogError({
  error,
  what,
  onRetry,
}: {
  error: unknown;
  /** What couldn't be loaded, such as "the calls". */
  what: string;
  onRetry: () => void;
}) {
  if (isForbidden(error))
    return (
      <div role="alert" className="flex flex-col items-center gap-2 py-10 text-center">
        <LockKey size={36} className="text-error" aria-hidden />
        <p className="font-semibold">
          {t('request-log.logError.youCantReadWhat', {
            what: what,
          })}
        </p>
        <p className="max-w-sm text-sm opacity-65">
          {t('request-log.logError.onlyThisOrganizationsOwnerAndDevelopers')}
        </p>
      </div>
    );
  if (isNotFound(error))
    return (
      <p role="alert" className="py-8 text-center text-sm opacity-65">
        {t('request-log.logError.octapNoLongerHasWhatCalls', {
          what: what,
        })}
      </p>
    );
  return <ErrorState error={error} onRetry={onRetry} />;
}

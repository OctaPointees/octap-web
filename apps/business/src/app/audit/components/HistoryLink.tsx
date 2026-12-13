import { ClockCounterClockwise } from 'phosphor-react';
import { Link } from 'react-router';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { historyPath } from '@/app/organization/utils';
import { cn } from '@/utils/cn';
import { readsHistoryOf } from '../domain/audit';
import { t } from '@octap/shared/i18n';

/**
 * "View history" for one item: the Audit page's action history, filtered to it. A Business
 * Developer reads only the integration's items (an API key, a webhook endpoint), so sees the link
 * on those alone.
 */
export function HistoryLink({
  targetType,
  targetId,
  compact,
  className,
}: {
  /** The target type Core records: `voucher`, `member`, `api_key`, `webhook_endpoint` or `campaign`. */
  targetType: 'voucher' | 'member' | 'api_key' | 'webhook_endpoint' | 'campaign';
  targetId: string;
  /** An icon only, for a table row; `label` names the item for screen readers. */
  compact?: { label: string };
  className?: string;
}) {
  const { owner, slug } = useOrganization();
  if (!readsHistoryOf(owner, targetType)) return null;
  if (compact)
    return (
      <Link
        to={historyPath(slug, targetType, targetId)}
        className={cn('btn btn-ghost btn-xs btn-square min-w-0', className)}
        aria-label={t('audit.historyLink.historyOfLabel', {
          label: compact.label,
        })}
        title={t('audit.historyLink.viewHistory')}
      >
        <ClockCounterClockwise size={14} aria-hidden />
      </Link>
    );
  return (
    <Link
      to={historyPath(slug, targetType, targetId)}
      className={cn('btn btn-ghost btn-sm gap-1.5', className)}
    >
      <ClockCounterClockwise size={16} aria-hidden /> {t('audit.historyLink.viewHistory')}
    </Link>
  );
}

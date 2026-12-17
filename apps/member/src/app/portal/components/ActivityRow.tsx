import { Link } from 'react-router';
import { CaretRight, HourglassMedium, XCircle } from 'phosphor-react';
import type { MemberPortalActivity } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
import { formatWhen, points } from '@/app/receipts/receipt-words';
import { activityLine, lineState, lineStateLabel } from '../portal-words';
import { t } from '@octap/shared/i18n';

/**
 * One history line, like a statement row: what happened and when on the left, the points it moved
 * on the right. A label appears only when something is unusual (still verifying, slow, or didn't go
 * through). The whole line opens its receipt.
 */
export function ActivityRow({ line, shop }: { line: MemberPortalActivity; shop: string }) {
  const state = lineState(line);
  const expired = line.kind === 'POINTS_EXPIRED';
  const text = activityLine(line, shop);
  const incoming = text.amount?.startsWith('+');
  const body = (
    <>
      <div className="min-w-0 flex-1">
        <p className={cn('font-medium', expired && 'text-base-content/60')}>{text.what}</p>
        <p className="text-sm text-base-content/70">
          {[text.detail, formatWhen(line.at)].filter(Boolean).join(' · ')}
        </p>
        {line.levelBonus && (
          <p className="text-sm text-base-content/70">
            {t('portal.activityRow.includesPointsLevelnameMemberBonus', {
              points: points(line.levelBonus.points),
              levelName: line.levelBonus.levelName,
            })}
          </p>
        )}
        {state && (
          <p
            className={cn(
              'mt-1 inline-flex items-center gap-1 text-xs font-medium',
              state === 'failed' ? 'text-error' : 'text-info',
            )}
          >
            {state === 'failed' ? (
              <XCircle size={14} weight="bold" aria-hidden />
            ) : (
              <HourglassMedium size={14} weight="bold" aria-hidden />
            )}
            {lineStateLabel(state)}
          </p>
        )}
        {state === 'pending' && (
          <p className="text-xs text-base-content/70">
            {t('portal.activityRow.pointsPendingDetail', { shop })}
          </p>
        )}
        {state === 'failed' && (
          <p className="text-xs text-base-content/70">
            {t('portal.activityRow.ifYouExpectedPointsHereContact', {
              shop: shop,
            })}
          </p>
        )}
      </div>
      {text.amount && (
        <p
          className={cn(
            'shrink-0 text-right font-semibold tabular-nums',
            // Expired points and a line that didn't go through never moved the balance.
            expired || state === 'failed'
              ? 'text-base-content/50 line-through'
              : incoming
                ? 'text-success'
                : '',
          )}
        >
          {text.amount}
        </p>
      )}
      {line.receiptPath && (
        <CaretRight size={16} className="shrink-0 text-base-content/40" aria-hidden />
      )}
    </>
  );
  const row = 'flex min-h-11 items-center gap-4 px-2 py-3';
  return (
    <li className="border-b border-base-300 last:border-b-0">
      {line.receiptPath ? (
        <Link to={line.receiptPath} className={cn(row, 'rounded-field hover:bg-base-200/60')}>
          {body}
        </Link>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  );
}

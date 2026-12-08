import { Link } from 'react-router';
import { CaretRight, HourglassMedium, XCircle } from 'phosphor-react';
import type { MemberPortalActivity } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
import { formatWhen, points } from '@/app/receipts/receipt-words';
import { activityLine, LINE_STATE_LABEL, lineState } from '../portal-words';

/**
 * One history line. A recorded line carries no label, only ›; a label appears only when something
 * is unusual (still recording, slow, or didn't go through). The whole line opens its receipt.
 */
export function ActivityRow({ line, shop }: { line: MemberPortalActivity; shop: string }) {
  const state = lineState(line);
  const expired = line.kind === 'POINTS_EXPIRED';
  const body = (
    <>
      <div className="min-w-0 flex-1">
        <p className={cn('font-medium', expired && 'text-base-content/60')}>
          {activityLine(line, shop)}
        </p>
        {line.levelBonus && (
          <p className="text-sm text-base-content/80">
            +{points(line.levelBonus.points)} bonus · {line.levelBonus.levelName} member
          </p>
        )}
        <p className="text-xs text-base-content/60">{formatWhen(line.at)}</p>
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
            {LINE_STATE_LABEL[state]}
          </p>
        )}
        {state === 'failed' && (
          <p className="text-xs text-base-content/70">
            If you expected points here, contact {shop}.
          </p>
        )}
      </div>
      {line.receiptPath && (
        <CaretRight size={16} className="shrink-0 text-base-content/40" aria-hidden />
      )}
    </>
  );
  const row = 'flex min-h-11 items-center gap-3 py-3';
  return (
    <li className="border-b border-base-300 last:border-b-0">
      {line.receiptPath ? (
        <Link to={line.receiptPath} className={cn(row, 'hover:bg-base-200/60')}>
          {body}
        </Link>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  );
}

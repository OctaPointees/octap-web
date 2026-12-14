import type { LinePoint } from '@octap/shared/components/charts';
import type { MembersTransactionsResponse } from '@octap/internal-sdk';
import { TX_LABEL } from '@/app/transactions/domain/transactions';
import { fmtDate, fmtDateTime, fmtNumber } from '@/utils/format';
import { t } from '@octap/shared/i18n';

type Transaction = MembersTransactionsResponse['items'][number];

/**
 * How a transaction moved the confirmed balance. Core sends every amount as a positive number, so
 * the type gives the direction. Pending and failed ones haven't moved it. A reversed earn did add
 * its points; the REVERSAL transaction is what takes them back.
 */
function balanceChange(tx: Transaction): number {
  const points = tx.pointsAmount ?? 0;
  switch (tx.transactionType) {
    case 'EARN':
      return tx.status === 'CONFIRMED' || tx.status === 'REVERSED' ? points : 0;
    case 'REDEEM':
    case 'EXPIRY':
    case 'REVERSAL':
      return tx.status === 'CONFIRMED' ? -points : 0;
    default:
      // Adjustments and transfers: taken as signed by Core.
      return tx.status === 'CONFIRMED' ? points : 0;
  }
}

/**
 * The member's balance after each transaction, oldest first, ending at their current balance.
 * Worked backwards from the current balance, so the latest point is always right even when only
 * the most recent transactions were loaded.
 */
export function balanceHistory(newestFirst: Transaction[], currentBalance: number): LinePoint[] {
  const points: LinePoint[] = [];
  let after = currentBalance;
  for (const tx of newestFirst) {
    const change = balanceChange(tx);
    if (!change) continue;
    const at = tx.confirmedAt ?? tx.createdAt;
    points.push({
      label: fmtDate(at),
      value: after,
      detail: t('members.balanceHistory.changeAt', {
        type: TX_LABEL[tx.transactionType] ?? tx.transactionType,
        n: fmtNumber(Math.abs(change)),
        at: fmtDateTime(at),
      }),
    });
    after -= change;
  }
  // Where the line starts: the balance before the oldest loaded transaction.
  if (points.length) {
    const oldest = newestFirst.at(-1)!;
    const at = oldest.confirmedAt ?? oldest.createdAt;
    points.push({
      label: fmtDate(at),
      value: after,
      detail: t('members.balanceHistory.beforeAt', {
        at: fmtDateTime(at),
      }),
    });
  }
  return points.reverse();
}

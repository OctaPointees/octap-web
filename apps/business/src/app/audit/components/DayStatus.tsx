import type { EvidencePeriodSummary } from '@octap/internal-sdk';
import { cn } from '@/utils/cn';
import { dayStatus } from '../domain/audit';

export function DayStatus({
  day,
}: {
  day: Pick<
    EvidencePeriodSummary,
    'status' | 'ledgerCount' | 'auditCount' | 'voucherCount' | 'checkResult'
  >;
}) {
  const { label, tone } = dayStatus(day);
  return <span className={cn('badge badge-soft badge-sm whitespace-nowrap', tone)}>{label}</span>;
}

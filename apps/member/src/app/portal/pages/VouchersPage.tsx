import type { MemberPortalVoucher } from '@octap/internal-sdk';
import { Card } from '@/app/layout/MemberShell';
import { useVouchers } from '@/queries/portal';
import { PortalShell } from '../components/PortalShell';
import { PortalProblem, PortalSkeleton } from '../components/PortalStates';
import { VoucherCard } from '../components/VoucherCard';

const GROUPS: { title: string; holds: MemberPortalVoucher['status'][] }[] = [
  { title: 'Ready to use', holds: ['ISSUING', 'AVAILABLE', 'IN_USE'] },
  { title: 'Used', holds: ['USED'] },
  { title: 'Expired', holds: ['EXPIRED', 'CANCELLED'] },
];

/** Ending soonest first; a voucher with no end date after every dated one. */
const byEnd = (a: MemberPortalVoucher, b: MemberPortalVoucher) =>
  (a.expiresAt ?? '9999').localeCompare(b.expiresAt ?? '9999');

/** The Vouchers tab: every voucher at every shop, in three groups. */
export default function VouchersPage() {
  const vouchers = useVouchers();
  if (vouchers.isError)
    return (
      <PortalShell>
        <PortalProblem onRetry={() => void vouchers.refetch()} />
      </PortalShell>
    );
  if (!vouchers.data)
    return (
      <PortalShell>
        <PortalSkeleton label="Loading your vouchers" />
      </PortalShell>
    );
  const all = vouchers.data.vouchers;
  return (
    <PortalShell>
      <h1 className="text-2xl font-semibold tracking-tight">Vouchers</h1>
      {all.length === 0 ? (
        <Card>
          <p className="py-4 text-center text-sm text-base-content/70">
            No vouchers yet. Vouchers you get at a shop show up here.
          </p>
        </Card>
      ) : (
        GROUPS.map(({ title, holds }) => {
          const group = all.filter((voucher) => holds.includes(voucher.status)).sort(byEnd);
          if (!group.length) return null;
          return (
            <section key={title} className="flex flex-col gap-3" aria-label={title}>
              <h2 className="text-lg font-semibold">{title}</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.map((voucher) => (
                  <VoucherCard key={voucher.serialCode} voucher={voucher} />
                ))}
              </div>
            </section>
          );
        })
      )}
    </PortalShell>
  );
}

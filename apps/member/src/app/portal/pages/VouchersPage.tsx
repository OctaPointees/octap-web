import { useSearchParams } from 'react-router';
import type { MemberPortalVoucher } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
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

/**
 * The Vouchers tab: every voucher at every shop, in three groups. "Shop" narrows it to one shop;
 * the choice sits in the address (`?shop=<membershipId>`), so a shop's page can link straight to it.
 */
export default function VouchersPage() {
  const vouchers = useVouchers();
  const [params, setParams] = useSearchParams();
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
  // Shops the customer holds vouchers at, in the order their vouchers come.
  const shops = [
    ...new Map(vouchers.data.vouchers.map((v) => [v.membershipId, v.shopName])).entries(),
  ];
  const picked = shops.some(([id]) => id === params.get('shop')) ? params.get('shop') : null;
  const all = vouchers.data.vouchers.filter((v) => !picked || v.membershipId === picked);
  const pick = (id: string | null) => setParams(id ? { shop: id } : {}, { replace: true });
  return (
    <PortalShell>
      <h1 className="text-2xl font-semibold tracking-tight">Vouchers</h1>
      {shops.length > 1 && (
        <div
          role="group"
          aria-label="Shop"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {[[null, 'All shops'] as const, ...shops].map(([id, name]) => (
            <button
              key={id ?? 'all'}
              type="button"
              aria-pressed={picked === id}
              onClick={() => pick(id)}
              className={cn(
                'btn btn-sm min-h-11 max-w-72 shrink-0 rounded-full font-medium',
                picked === id ? 'btn-primary' : 'btn-outline border-base-300 bg-base-100',
              )}
            >
              <span className="truncate">{name}</span>
            </button>
          ))}
        </div>
      )}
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
                  <VoucherCard key={voucher.serialCode} voucher={voucher} showShop={!picked} />
                ))}
              </div>
            </section>
          );
        })
      )}
    </PortalShell>
  );
}

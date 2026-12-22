import { Link } from 'react-router';
import { Clock, Ticket } from 'phosphor-react';
import type { MemberPortalVoucher } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
import { formatShortDay, isSoon, lastUseDay } from '../portal-words';
import { usePrograms } from '@/queries/portal';
import { ReportAction } from './ReportAction';
import { t } from '@octap/shared/i18n';

/** The card's last line: until when it can be used, or what became of it. */
function statusLine(voucher: MemberPortalVoucher): string {
  switch (voucher.status) {
    case 'AVAILABLE':
      return lastUseDay(voucher);
    // Claimed, given or used, and not confirmed yet.
    case 'ISSUING':
    case 'IN_USE':
      return t('portal.voucherCard.verifying');
    case 'USED':
      return t('portal.voucherCard.used');
    case 'EXPIRED':
      return voucher.expiresAt
        ? t('portal.voucherCard.expiredOnExpiresat', {
            expiresAt: formatShortDay(voucher.expiresAt),
          })
        : t('portal.voucherCard.expired');
    case 'CANCELLED':
      return t('portal.voucherCard.cancelledByShopname', {
        shopName: voucher.shopName,
      });
  }
}

/** A voucher, small: its name, the shop, and until when it can be used. Opens M3. */
export function VoucherCard({
  voucher,
  className,
  showShop = true,
}: {
  voucher: MemberPortalVoucher;
  className?: string;
  /** Off on the shop's own page, where the shop is already the heading. */
  showShop?: boolean;
}) {
  const soon = voucher.status === 'AVAILABLE' && isSoon(voucher.expiresAt);
  const over = voucher.status === 'EXPIRED' || voucher.status === 'CANCELLED';
  // The voucher doesn't carry its shop's status: a shop that left OctaP can't answer a report, and
  // until the programs list arrives the card can't tell, so it offers none.
  const programs = usePrograms();
  const shop = programs.data?.programs.find(
    (program) => program.membershipId === voucher.membershipId,
  )?.shop;
  const reportable =
    voucher.disputable && voucher.voucherOwnershipId && shop && shop.status === 'ACTIVE';
  const card = (
    <Link
      to={`/vouchers/${encodeURIComponent(voucher.serialCode)}`}
      className={cn(
        'flex min-h-11 flex-col gap-1 rounded-box border border-base-300 bg-base-100 p-4 hover:border-primary/50',
        over && 'opacity-60',
        className,
      )}
    >
      <span className="flex items-center gap-2 font-semibold">
        <Ticket size={18} className="shrink-0 text-primary" aria-hidden />
        <span className="line-clamp-2">{voucher.title}</span>
      </span>
      {showShop && (
        <span className="line-clamp-1 text-sm text-base-content/70">{voucher.shopName}</span>
      )}
      <span className={cn('text-sm text-base-content/70', soon && 'font-medium text-base-content')}>
        {soon && <Clock size={14} className="mr-1 inline align-[-2px]" aria-hidden />}
        {statusLine(voucher)}
      </span>
    </Link>
  );
  if (!reportable) return card;
  // A used copy that can be disputed: the report sits under the card, outside its link.
  return (
    <div className="flex flex-col gap-1">
      {card}
      <ReportAction
        membershipId={voucher.membershipId}
        subject={{ voucherOwnershipId: voucher.voucherOwnershipId! }}
      />
    </div>
  );
}

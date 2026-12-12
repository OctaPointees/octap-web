import { Ticket } from 'phosphor-react';
import { cn } from '../utils';
import type { VoucherFace } from './model';
import { t } from '../i18n';

/**
 * A voucher drawn as a ticket, the way a member holds it: what it gives on the left, its price and
 * serial on the tear-off stub. A voucher that is no longer open carries a stamp ("Used").
 */
export function VoucherTicket({
  voucher,
  className,
}: {
  voucher: VoucherFace;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative flex overflow-hidden rounded-box text-primary-content shadow-[0_8px_20px_-10px] shadow-primary/60',
        'bg-[radial-gradient(130%_120%_at_0%_0%,color-mix(in_oklab,var(--color-primary),white_16%),var(--color-primary)_55%,color-mix(in_oklab,var(--color-primary),black_18%))]',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-4">
        <span className="flex items-center gap-1.5 text-xs text-primary-content/80">
          <Ticket size={14} weight="fill" aria-hidden />
          {t('evidence.voucherTicket.voucher')}
          {voucher.code && <span className="font-mono">· {voucher.code}</span>}
        </span>
        <p className="text-lg leading-snug font-semibold text-balance">{voucher.title}</p>
        {voucher.benefit && <p className="text-sm text-primary-content/90">{voucher.benefit}</p>}
        {voucher.validity && <p className="text-xs text-primary-content/75">{voucher.validity}</p>}
      </div>

      {/* The stub: a dashed tear line with a notch at each end. */}
      <div className="relative flex w-36 shrink-0 flex-col items-center justify-center gap-1 border-l-2 border-dashed border-primary-content/35 bg-black/12 px-3 py-4 text-center">
        <span className="absolute -top-2.5 -left-2.5 size-5 rounded-full bg-base-100" aria-hidden />
        <span
          className="absolute -bottom-2.5 -left-2.5 size-5 rounded-full bg-base-100"
          aria-hidden
        />
        <span className="text-xs text-primary-content/75">{t('evidence.voucherTicket.price')}</span>
        <span className="text-base leading-tight font-semibold tabular-nums">{voucher.price}</span>
        {voucher.serial && (
          <>
            <span className="mt-1 text-xs text-primary-content/75">
              {t('evidence.voucherTicket.serial')}
            </span>
            <span className="block max-w-full truncate font-mono text-xs" title={voucher.serial}>
              {voucher.serial}
            </span>
          </>
        )}
      </div>

      {voucher.stamp && (
        <span className="pointer-events-none absolute top-3 right-40 -rotate-12 rounded-field border-2 border-primary-content/80 px-2 py-0.5 text-sm font-bold tracking-widest text-primary-content/90 uppercase">
          {voucher.stamp}
        </span>
      )}
    </div>
  );
}

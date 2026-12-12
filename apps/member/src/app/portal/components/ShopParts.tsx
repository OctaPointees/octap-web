import { useState } from 'react';
import { ArrowSquareOut, ShieldCheck } from 'phosphor-react';
import type { MemberPortalShop } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
import { t } from '@octap/shared/i18n';

/** The shop's logo, or the first letter of its name when it has none or it fails to load. */
export function ShopLogo({
  shop,
  size = 'md',
}: {
  shop: MemberPortalShop | { name: string; logoUrl: string | null };
  size?: 'sm' | 'md';
}) {
  const [failed, setFailed] = useState(false);
  const box = size === 'sm' ? 'size-9 text-base' : 'size-11 text-lg';
  if (shop.logoUrl && !failed)
    return (
      <img
        src={shop.logoUrl}
        alt=""
        className={cn(box, 'shrink-0 rounded-full bg-base-100 object-cover ring-1 ring-base-300')}
        onError={() => setFailed(true)}
      />
    );
  return (
    <span
      className={cn(
        box,
        'grid shrink-0 place-items-center rounded-full bg-primary/15 font-semibold text-primary',
      )}
      aria-hidden
    >
      {shop.name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** "✓ Verified business": only when the shop's identity check says so, never assumed. */
export function VerifiedBusiness({ shop }: { shop: MemberPortalShop }) {
  if (!shop.verifiedBusiness) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
      <ShieldCheck size={14} weight="fill" aria-hidden />
      {t('portal.shopParts.verifiedBusiness')}
    </span>
  );
}

/**
 * "Go to <Shop>'s website", where the customer spends points and picks vouchers. A shop with no
 * sign-in website, or one that left OctaP, gets a plain sentence instead.
 */
export function GoToShop({ shop, className }: { shop: MemberPortalShop; className?: string }) {
  if (shop.status !== 'ACTIVE') return null;
  if (!shop.websiteUrl)
    return (
      <p className={cn('text-sm text-base-content/70', className)}>
        {t('portal.shopParts.useYourPointsAtName', {
          name: shop.name,
        })}
      </p>
    );
  return (
    <a
      href={shop.websiteUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn('btn btn-primary min-h-11 w-full', className)}
    >
      {t('portal.shopParts.goToNameSWebsite', {
        name: shop.name,
      })}
      <ArrowSquareOut size={16} aria-hidden />
    </a>
  );
}

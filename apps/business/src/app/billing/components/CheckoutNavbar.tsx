import { Link } from 'react-router';
import { ArrowLeft } from 'phosphor-react';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { billingPath } from '@/app/organization/utils';
import { t } from '@octap/shared/i18n';

/**
 * The checkout's own bar, in place of the sidebar and top bar: buying is one task, so the only way
 * on is back to Plan & Billing. The organization and role stay in view, so nobody pays for the
 * wrong one.
 */
export function CheckoutNavbar() {
  const { slug, membership, owner } = useOrganization();
  return (
    <header className="sticky top-0 z-30 border-b border-base-300 bg-base-100">
      <div className="flex h-16 items-center gap-4 px-4 sm:px-6">
        <Link
          to={billingPath(slug)}
          aria-label={t('billing.checkoutNavbar.backToPlanBilling')}
          className="shrink-0 rounded-field outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <img src="/favicon.svg" className="size-10" alt="" />
        </Link>
        <Link
          to={billingPath(slug)}
          className="flex items-center gap-2 rounded-field px-2 py-1 text-sm opacity-75 outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ArrowLeft size={16} aria-hidden />
          {t('billing.checkoutNavbar.backToPlanBilling')}
        </Link>
        <div className="ml-auto flex min-w-0 items-center gap-3">
          <span className="truncate font-semibold">{membership.name}</span>
          <span className="badge badge-sm border-base-300 bg-base-200 font-medium tracking-wide uppercase">
            {owner ? t('billing.checkoutNavbar.owner') : t('billing.checkoutNavbar.developer')}
          </span>
        </div>
      </div>
    </header>
  );
}

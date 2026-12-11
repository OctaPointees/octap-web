import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { CreditCard } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { useNow } from '@octap/shared/notifications';
import { EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useLiveUpdates } from '@/app/live/useLiveUpdates';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { billingPath } from '@/app/organization/utils';
import { pendingOrder } from './domain/license';
import { useLicense, useLicenseOrders } from './hooks/useLicense';
import { Checkout, type CheckoutStart } from './components/Checkout';
import { CheckoutNavbar } from './components/CheckoutNavbar';
import { t } from '@octap/shared/i18n';

const statusOf = (error: unknown) => (error as { status?: unknown } | null)?.status;

/**
 * Buying or renewing a plan (OCT-331), on its own page: its bar replaces the sidebar and top bar, so
 * the Owner stays on the one task. Where it starts comes from the link (`checkoutPath`), and the QR
 * code's order goes into the URL, so a reload shows the same payment.
 */
export default function CheckoutPage() {
  const { slug, owner, organization } = useOrganization();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const license = useLicense();
  const orders = useLicenseOrders();
  const now = useNow();
  // A matched transfer shows at once, as it does on the other pages.
  useLiveUpdates();

  if (!owner) return <Navigate to={billingPath(slug)} replace />;

  const exit = () => navigate(billingPath(slug));
  const back = (
    <Button className="btn-primary" onClick={exit}>
      {t('billing.checkoutPage.backToPlanBilling')}
    </Button>
  );
  const current = license.data?.license ?? null;
  const waiting = pendingOrder(orders.data, now);

  /** Where the steps start, from the link: a payment, a plan's terms, a renewal, or the plans. */
  const startOf = (): CheckoutStart => {
    const asked = params.get('order');
    const order = asked && orders.data?.find((o) => o.id === asked);
    if (order) return { step: 'pay', order };
    const plan = params.get('plan');
    if (plan) return { step: 'term', planId: plan };
    if (params.has('renew')) {
      if (waiting) return { step: 'pay', order: waiting };
      if (current && current.tier !== 'TRIAL') return { step: 'term', planId: current.planId };
    }
    return { step: 'plan' };
  };

  const error = license.error ?? orders.error;
  const content =
    organization.status !== 'ACTIVE' ? (
      <EmptyState
        icon={CreditCard}
        title={t('billing.checkoutPage.plansCantBeBoughtRightNow')}
        description={t('billing.checkoutPage.yourOrganizationIsntActiveContactOctap')}
        action={back}
      />
    ) : statusOf(orders.error) === 503 ? (
      // Core answers 503 until SePay's bank account is set: there is nothing to pay into yet.
      <EmptyState
        icon={CreditCard}
        title={t('billing.checkoutPage.onlinePaymentIsntAvailableYet')}
        description={t('billing.checkoutPage.contactOctapToRenewOrChange')}
        action={back}
      />
    ) : error ? (
      <ErrorState
        error={error}
        onRetry={() => void (license.error ? license.refetch() : orders.refetch())}
      />
    ) : !license.data || !orders.data ? (
      <Loader variant="loading2" size="lg" block className="min-h-64" />
    ) : (
      <Checkout
        start={startOf()}
        license={current}
        usage={license.data.usage ?? null}
        pending={waiting}
        onExit={exit}
        onPlaced={(order) => setParams({ order: order.id }, { replace: true })}
      />
    );

  return (
    <div className="flex min-h-dvh flex-col bg-base-200">
      <CheckoutNavbar />
      <main className="mx-auto w-full max-w-5xl flex-1 animate-page-in px-4 py-8 sm:px-6">
        {content}
      </main>
    </div>
  );
}

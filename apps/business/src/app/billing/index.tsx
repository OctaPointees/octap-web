import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { ArrowsClockwise, CreditCard, Swap } from 'phosphor-react';
import type { LicenseOrderDto } from '@octap/internal-sdk';
import { Button, ConfirmDialog } from '@octap/shared/components';
import { useNow } from '@octap/shared/notifications';
import { EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { checkoutPath } from '@/app/organization/utils';
import { pendingOrder, PURCHASE_KIND_WORDS, purchaseTiming, shownPrice } from './domain/license';
import { useCancelOrder, useLicense, useLicenseOrders, useLicensePlans } from './hooks/useLicense';
import { LicenseCard, UsageCard } from './components/LicenseSummary';
import { OrdersCard, PendingOrderCard } from './components/OrdersCard';
import { AssistantUsageCard } from './components/AssistantUsageCard';
import { useAssistantUsage } from './hooks/useAssistantUsage';
import { t } from '@octap/shared/i18n';

const statusOf = (error: unknown) => (error as { status?: unknown } | null)?.status;

/**
 * Plan & Billing: the license in force, what is used of it, and, for the Owner, its
 * payments and what the dashboard assistant used. Buying or renewing happens on the checkout page. A
 * Business Developer sees the license and usage only. The page follows Core's event stream, so a
 * matched transfer shows here without a reload.
 */
export default function BillingPage() {
  const { slug, owner, organization } = useOrganization();
  const navigate = useNavigate();
  const license = useLicense();
  const orders = useLicenseOrders();
  // For the plan's price beside its name. Only the Owner buys, so only the Owner asks.
  const plans = useLicensePlans(owner);
  const cancel = useCancelOrder();
  const assistantUsage = useAssistantUsage();
  const now = useNow(1000);
  const [params] = useSearchParams();
  const [canceling, setCanceling] = useState<LicenseOrderDto | null>(null);

  const current = license.data?.license ?? null;
  const usage = license.data?.usage ?? null;
  const waiting = owner ? pendingOrder(orders.data, now) : null;
  // Core answers 503 until SePay's bank account is set: there is nothing to pay into yet.
  const paymentsOff = statusOf(orders.error) === 503;
  const canBuy = owner && organization.status === 'ACTIVE' && !paymentsOff;
  const showOrder = (order: LicenseOrderDto) => navigate(checkoutPath(slug, { order: order.id }));

  // `#usage` from the banner: scroll there once the cards are on screen.
  const { hash } = useLocation();
  const loaded = !!license.data;
  useEffect(() => {
    if (loaded && hash === '#usage')
      document.getElementById('usage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [loaded, hash]);

  // Links from before the checkout had its own page: `?checkout=renew` or `?checkout=plans`.
  const oldLink = params.get('checkout');
  if (oldLink)
    return (
      <Navigate
        to={checkoutPath(slug, oldLink === 'renew' ? { renew: true } : undefined)}
        replace
      />
    );

  const renewable = current && current.tier !== 'TRIAL';
  const plainButton = 'border-base-300 bg-base-100 shadow-xs';
  const actions = canBuy && license.data && (
    <>
      <Button
        className={current ? plainButton : 'btn-primary'}
        onClick={() => navigate(checkoutPath(slug))}
      >
        <Swap size={16} className="mr-2" aria-hidden />{' '}
        {current ? t('billing.billing.changePlan') : t('billing.billing.chooseAPlan')}
      </Button>
      {renewable && (
        <Button
          className={plainButton}
          onClick={() =>
            waiting ? showOrder(waiting) : navigate(checkoutPath(slug, { plan: current.planId }))
          }
        >
          <ArrowsClockwise size={16} className="mr-2" aria-hidden /> {t('billing.billing.renew')}
        </Button>
      )}
    </>
  );
  const plan = plans.data?.find((plan) => plan.id === current?.planId);
  const monthlyPriceVnd = plan && shownPrice(plan);

  return (
    <>
      <PageHeader
        title={t('billing.billing.planBilling')}
        description={t('billing.billing.yourOctapLicenseWhatYouveUsed')}
        actions={actions}
      />

      {license.error ? (
        statusOf(license.error) === 403 ? (
          <EmptyState
            icon={CreditCard}
            title={t('billing.billing.youCantViewBilling')}
            description={t('billing.billing.onlyTheOrganizationsOwnerAndDevelopers')}
          />
        ) : (
          <ErrorState error={license.error} onRetry={() => void license.refetch()} />
        )
      ) : !license.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-64" />
      ) : (
        <div className="flex flex-col gap-4">
          {!owner && (
            <p className="text-sm opacity-70">{t('billing.billing.onlyTheOwnerCanBuyOr')}</p>
          )}
          {owner && paymentsOff && (
            <div role="status" className="alert alert-info alert-soft text-sm">
              {t('billing.billing.onlinePaymentIsntAvailableYetContact')}
            </div>
          )}

          {current ? (
            <div className={waiting ? 'grid gap-4 lg:grid-cols-[3fr_2fr]' : 'grid gap-4'}>
              <LicenseCard license={current} monthlyPriceVnd={monthlyPriceVnd} />
              {waiting && (
                <PendingOrderCard
                  order={waiting}
                  kind={PURCHASE_KIND_WORDS[purchaseTiming(current, waiting.tier).kind]}
                  onShow={() => showOrder(waiting)}
                  onCancel={() => setCanceling(waiting)}
                />
              )}
            </div>
          ) : (
            <EmptyState
              icon={CreditCard}
              title={t('billing.billing.noLicenseYet')}
              description={t('billing.billing.yourOrganizationIsntLimitedForNow')}
              action={
                canBuy && (
                  <Button
                    className="btn-primary btn-sm"
                    onClick={() => navigate(checkoutPath(slug))}
                  >
                    {t('billing.billing.chooseAPlan')}
                  </Button>
                )
              }
            />
          )}

          {current && usage && (
            <div id="usage" className="scroll-mt-20">
              <UsageCard license={current} usage={usage} />
            </div>
          )}

          {owner && (
            <AssistantUsageCard
              summary={assistantUsage.data}
              error={assistantUsage.error}
              onRetry={() => void assistantUsage.refetch()}
            />
          )}

          {owner && !paymentsOff && (
            <OrdersCard
              orders={orders.data}
              error={orders.error}
              onRetry={() => void orders.refetch()}
              onOpen={showOrder}
            />
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!canceling}
        onOpenChange={(next) => !next && setCanceling(null)}
        title={t('billing.billing.cancelThisPayment')}
        description={t('billing.billing.itsQrCodeStopsWorkingDont')}
        confirmLabel={t('billing.billing.cancelPayment')}
        tone="error"
        loading={cancel.isPending}
        onConfirm={() =>
          canceling && cancel.mutate(canceling, { onSettled: () => setCanceling(null) })
        }
      />
    </>
  );
}

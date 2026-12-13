import { useState } from 'react';
import { Navigate } from 'react-router';
import { Plus, ShareNetwork } from 'phosphor-react';
import { Button, useRowFlash } from '@octap/shared/components';
import { Card, EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { useLicenseFeature } from '@/app/billing/hooks/useLicense';
import { PlanLockedButton } from '@/app/billing/components/PlanLock';
import { DeliveryList } from './components/DeliveryList';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS } from '@/components/layout/docs';
import { WEBHOOK_AUTO_DISABLE_AFTER_HOURS } from '@octap/contracts';
import { AddEndpointDialog } from './components/EndpointDialogs';
import { webhookPath } from '@/app/organization/utils';
import { useEndpointActions } from './hooks/useEndpointActions';
import { EndpointList } from './components/EndpointList';
import { WebhookStats } from './components/WebhookStats';
import { DELIVERY_HEADERS, EVENT_TYPES, MAX_ATTEMPTS } from './domain/webhooks';
import {
  DELIVERY_PARAMS,
  deliveryParams,
  readDeliveryFilters,
  type DeliveryFilters,
} from './domain/deliveries';
import { useUrlFilters } from '@/utils/useUrlFilters';
import { useWebhookDeliveries, useWebhookEndpoints } from './hooks/useWebhooks';
import { Loader } from '@/components/shared/Loader';
import { t } from '@octap/shared/i18n';

/** How to receive events: the headers on every request and the events OctaP sends. */
function ReceivingGuide() {
  return (
    <Card>
      <details className="group text-sm">
        <summary className="cursor-pointer font-semibold select-none">
          {t('webhooks.webhooks.howToReceiveEvents')}
        </summary>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="font-medium">{t('webhooks.webhooks.everyRequest')}</h3>
            <p className="opacity-70">
              {t('webhooks.webhooks.aJson')} <code className="font-mono">POST</code>
              {t('webhooks.webhooks.answerWithAny2xxStatusWithin', {
                MAX_ATTEMPTS: MAX_ATTEMPTS,
                WEBHOOK_AUTO_DISABLE_AFTER_HOURS: WEBHOOK_AUTO_DISABLE_AFTER_HOURS,
              })}
            </p>
            <dl className="flex flex-col gap-2">
              {DELIVERY_HEADERS.map((header) => (
                <div key={header.name}>
                  <dt className="font-mono text-xs font-semibold">{header.name}</dt>
                  <dd className="opacity-70">{header.meaning}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-medium">{t('webhooks.webhooks.events')}</h3>
            <dl className="flex flex-col gap-1.5">
              {EVENT_TYPES.map((event) => (
                <div key={event.type} className="grid gap-x-3 sm:grid-cols-[14rem_minmax(0,1fr)]">
                  <dt className="font-mono text-xs">{event.type}</dt>
                  <dd className="opacity-70">{event.meaning}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </details>
    </Card>
  );
}

/**
 * Where OctaP sends events about the organization's points and vouchers, and how sending them went.
 * The Owner and Developers can see webhooks, send a test event and resend failed deliveries; only
 * the Owner adds and edits endpoints, issues secrets and turns endpoints off or on.
 */
export default function WebhooksPage() {
  const { owner, slug } = useOrganization();
  const webhooksIncluded = useLicenseFeature('webhooks');
  const endpoints = useWebhookEndpoints();
  // The newest deliveries: the endpoints' figures, and the latest and failed ones below.
  const deliveries = useWebhookDeliveries();
  const url = useUrlFilters(DELIVERY_PARAMS);
  const filters = readDeliveryFilters(url.values);
  const setFilters = (next: DeliveryFilters) => url.set(deliveryParams(next));
  const { flashRow, isFlashing } = useRowFlash();
  const [adding, setAdding] = useState(false);
  const { actionsFor, dialogs } = useEndpointActions();

  // An old link to one endpoint's deliveries opens that endpoint's page.
  if (filters.endpointId)
    return (
      <Navigate
        replace
        to={webhookPath(slug, filters.endpointId, {
          event: filters.eventType || undefined,
          status: filters.status === 'all' ? undefined : filters.status,
          delivery: filters.deliveryId || undefined,
        })}
      />
    );

  const error = endpoints.error ?? deliveries.error;
  return (
    <>
      <PageHeader
        title={t('webhooks.webhooks.webhooks')}
        description={t('webhooks.webhooks.whereOctapSendsEventsAboutYour')}
        actions={
          <>
            <DocsLink href={DOCS.webhooks}>{t('webhooks.webhooks.receivingWebhooks')}</DocsLink>
            {owner &&
              (webhooksIncluded ? (
                <Button className="btn-primary" onClick={() => setAdding(true)}>
                  <span className="flex items-center gap-2">
                    <Plus size={16} aria-hidden />
                    {t('webhooks.webhooks.addEndpoint')}
                  </span>
                </Button>
              ) : (
                <PlanLockedButton feature="webhooks">
                  {t('webhooks.webhooks.addEndpoint')}
                </PlanLockedButton>
              ))}
          </>
        }
      />

      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void endpoints.refetch();
            void deliveries.refetch();
          }}
        />
      ) : !endpoints.data || !deliveries.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-64" />
      ) : !endpoints.data.length ? (
        <div className="animate-reveal flex flex-col gap-4">
          <Card>
            <EmptyState
              icon={ShareNetwork}
              title={t('webhooks.webhooks.noEndpointsYet')}
              description={
                owner
                  ? t('webhooks.webhooks.addAUrlOnYourServer')
                  : t('webhooks.webhooks.askYourOrganizationsOwnerToAdd')
              }
              action={
                owner &&
                (webhooksIncluded ? (
                  <Button className="btn-primary btn-sm" onClick={() => setAdding(true)}>
                    {t('webhooks.webhooks.addEndpoint')}
                  </Button>
                ) : (
                  <PlanLockedButton feature="webhooks" className="btn-sm">
                    {t('webhooks.webhooks.addEndpoint')}
                  </PlanLockedButton>
                ))
              }
            />
          </Card>
          <ReceivingGuide />
        </div>
      ) : (
        <div className="animate-reveal flex flex-col gap-4">
          <WebhookStats deliveries={deliveries.data} endpoints={endpoints.data} />
          <EndpointList
            endpoints={endpoints.data}
            deliveries={deliveries.data}
            isHighlighted={isFlashing}
            actionsFor={actionsFor}
          />
          {/* The latest few deliveries and every failed one; each endpoint's page has them all. */}
          <DeliveryList
            deliveries={deliveries.data}
            loading={false}
            endpoints={endpoints.data}
            filters={filters}
            onFilter={setFilters}
            brief
          />
          <ReceivingGuide />
        </div>
      )}

      <AddEndpointDialog open={adding} onAdded={flashRow} onClose={() => setAdding(false)} />
      {dialogs}
    </>
  );
}

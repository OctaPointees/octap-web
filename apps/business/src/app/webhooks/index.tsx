import { useState } from 'react';
import { Plus, ShareNetwork } from 'phosphor-react';
import { Button, ConfirmDialog, useRowFlash } from '@octap/shared/components';
import { Card, EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { useLicenseFeature } from '@/app/billing/hooks/useLicense';
import { PlanLockedButton } from '@/app/billing/components/PlanLock';
import { DeliveryList } from './components/DeliveryList';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS } from '@/components/layout/docs';
import { WEBHOOK_AUTO_DISABLE_AFTER_HOURS } from '@octap/contracts';
import {
  AddEndpointDialog,
  EditEndpointDialog,
  ReplayFailedDialog,
  RotateSecretDialog,
  SendTestDialog,
} from './components/EndpointDialogs';
import { EndpointList } from './components/EndpointList';
import {
  DELIVERY_HEADERS,
  EVENT_TYPES,
  MAX_ATTEMPTS,
  type DeliveryFilter,
} from './domain/webhooks';
import {
  DELIVERY_PARAMS,
  deliveryParams,
  NO_DELIVERY_FILTERS,
  readDeliveryFilters,
  type DeliveryFilters,
} from './domain/deliveries';
import { useUrlFilters } from '@/utils/useUrlFilters';
import {
  useSetEndpointActive,
  useWebhookDeliveries,
  useWebhookEndpoints,
  type WebhookEndpoint,
} from './hooks/useWebhooks';
import { Loader } from '@/components/shared/Loader';

/** How to receive events: the headers on every request and the events OctaP sends. */
function ReceivingGuide() {
  return (
    <Card>
      <details className="group text-sm">
        <summary className="cursor-pointer font-semibold select-none">
          How to receive events
        </summary>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="font-medium">Every request</h3>
            <p className="opacity-70">
              A JSON <code className="font-mono">POST</code>. Answer with any 2xx status within 10
              seconds. Anything else is tried again, up to {MAX_ATTEMPTS} tries in all over about 3
              days, waiting 1, 5 and 30 minutes, 2, 5 and 10 hours, then a day twice. After that it
              shows as failed, and you can send it again. An endpoint that gets nothing through for{' '}
              {WEBHOOK_AUTO_DISABLE_AFTER_HOURS} hours is turned off, and you are notified.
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
            <h3 className="font-medium">Events</h3>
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
  const { owner } = useOrganization();
  const webhooksIncluded = useLicenseFeature('webhooks');
  const endpoints = useWebhookEndpoints();
  // Every recent delivery, for the endpoints' figures; the list below may be narrowed (D-14).
  const deliveries = useWebhookDeliveries();
  const url = useUrlFilters(DELIVERY_PARAMS);
  const filters = readDeliveryFilters(url.values);
  const setFilters = (next: DeliveryFilters) => url.set(deliveryParams(next));
  const shown = useWebhookDeliveries(filters);
  const showDeliveries = (endpoint: WebhookEndpoint, status: DeliveryFilter = 'all') => {
    setFilters({ ...NO_DELIVERY_FILTERS, endpointId: endpoint.id, status });
    document.getElementById('deliveries')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const setActive = useSetEndpointActive();
  const { flashRow, isFlashing } = useRowFlash();
  const [adding, setAdding] = useState(false);
  const [rotating, setRotating] = useState<WebhookEndpoint | null>(null);
  const [turningOff, setTurningOff] = useState<WebhookEndpoint | null>(null);
  const busyId = setActive.isPending ? setActive.variables.id : null;
  const [testing, setTesting] = useState<WebhookEndpoint | null>(null);
  const [editing, setEditing] = useState<WebhookEndpoint | null>(null);
  const [replaying, setReplaying] = useState<{
    endpoint: WebhookEndpoint;
    openedAt: number;
  } | null>(null);

  const toggle = (endpoint: WebhookEndpoint) => {
    // Turning off stops events, so it asks first. Turning on needs no second look.
    if (endpoint.status === 'ACTIVE') setTurningOff(endpoint);
    else setActive.mutate({ id: endpoint.id, active: true });
  };

  const error = endpoints.error ?? deliveries.error;
  return (
    <>
      <PageHeader
        title="Webhooks"
        description="Where OctaP sends events about your points and vouchers, and how sending them went."
        actions={
          <>
            <DocsLink href={DOCS.webhooks}>Receiving webhooks</DocsLink>
            {owner &&
              (webhooksIncluded ? (
                <Button className="btn-primary" onClick={() => setAdding(true)}>
                  <span className="flex items-center gap-2">
                    <Plus size={16} aria-hidden />
                    Add endpoint
                  </span>
                </Button>
              ) : (
                <PlanLockedButton feature="webhooks">Add endpoint</PlanLockedButton>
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
              title="No endpoints yet"
              description={
                owner
                  ? 'Add a URL on your server, and OctaP tells it when members earn, spend or claim.'
                  : "Ask your organization's Owner to add a URL on your server. OctaP then tells it when members earn, spend or claim."
              }
              action={
                owner &&
                (webhooksIncluded ? (
                  <Button className="btn-primary btn-sm" onClick={() => setAdding(true)}>
                    Add endpoint
                  </Button>
                ) : (
                  <PlanLockedButton feature="webhooks" className="btn-sm">
                    Add endpoint
                  </PlanLockedButton>
                ))
              }
            />
          </Card>
          <ReceivingGuide />
        </div>
      ) : (
        <div className="animate-reveal flex flex-col gap-4">
          <EndpointList
            endpoints={endpoints.data}
            deliveries={deliveries.data}
            owner={owner}
            busyId={busyId}
            isHighlighted={isFlashing}
            onTest={setTesting}
            onShowDeliveries={showDeliveries}
            onReplay={(endpoint) => setReplaying({ endpoint, openedAt: Date.now() })}
            onEdit={setEditing}
            onRotate={setRotating}
            onToggle={toggle}
          />
          {/* The endpoints' "Deliveries" scrolls here. */}
          <div id="deliveries" className="scroll-mt-4">
            <DeliveryList
              deliveries={shown.data ?? []}
              loading={shown.isPlaceholderData || !shown.data}
              endpoints={endpoints.data}
              filters={filters}
              onFilter={setFilters}
            />
          </div>
          <ReceivingGuide />
        </div>
      )}

      <AddEndpointDialog open={adding} onAdded={flashRow} onClose={() => setAdding(false)} />
      <RotateSecretDialog endpoint={rotating} onClose={() => setRotating(null)} />
      <SendTestDialog endpoint={testing} onClose={() => setTesting(null)} />
      <EditEndpointDialog endpoint={editing} onClose={() => setEditing(null)} />
      <ReplayFailedDialog
        endpoint={replaying?.endpoint ?? null}
        openedAt={replaying?.openedAt ?? 0}
        onClose={() => setReplaying(null)}
      />
      <ConfirmDialog
        open={!!turningOff}
        onOpenChange={(open) => !open && setTurningOff(null)}
        title="Turn off this endpoint?"
        description="OctaP stops sending it events until you turn it back on. Events in between are not sent later."
        confirmLabel="Turn off"
        tone="warning"
        loading={setActive.isPending}
        onConfirm={() =>
          turningOff &&
          setActive.mutate(
            { id: turningOff.id, active: false },
            { onSuccess: () => setTurningOff(null) },
          )
        }
      >
        {turningOff && <code className="font-mono text-sm break-all">{turningOff.url}</code>}
      </ConfirmDialog>
    </>
  );
}

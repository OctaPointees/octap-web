import type { ReactNode } from 'react';
import { ArrowLeft, PaperPlaneTilt, PencilSimple, Power, Warning } from 'phosphor-react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button, MoreMenu } from '@octap/shared/components';
import { CopyButton } from '@/components/shared/Controls';
import { Card, EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useUrlFilters } from '@/utils/useUrlFilters';
import { fmtDate, fmtDateTime } from '@/utils/format';
import { DeliveryList } from './components/DeliveryList';
import { WebhookStats } from './components/WebhookStats';
import { EndpointStatus } from './components/EndpointList';
import {
  DELIVERY_PARAMS,
  deliveryParams,
  isId,
  NO_DELIVERY_FILTERS,
  readDeliveryFilters,
  type DeliveryFilters,
} from './domain/deliveries';
import { eventsLabel, failureNote } from './domain/webhooks';
import { useEndpointActions } from './hooks/useEndpointActions';
import { useWebhookDeliveries, useWebhookEndpoints } from './hooks/useWebhooks';
import { t } from '@octap/shared/i18n';

/** A label and its value, one row of the endpoint's details. */
function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 px-5 py-3 text-sm">
      <dt className="shrink-0 opacity-60">{label}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{children}</dd>
    </div>
  );
}

/**
 * One webhook endpoint: where it sends and what, whether it is on and why not, its actions, and
 * its deliveries, narrowed by event or outcome in the URL (D-14).
 */
export default function WebhookDetailPage() {
  const { endpointId = '' } = useParams();
  const endpoints = useWebhookEndpoints();
  const url = useUrlFilters(DELIVERY_PARAMS);
  const filters = { ...readDeliveryFilters(url.values), endpointId };
  const setFilters = (next: DeliveryFilters) => url.set({ ...deliveryParams(next), endpoint: '' });
  // An id that can't be Core's is "No such endpoint" below; its deliveries aren't asked for.
  const enabled = isId(endpointId);
  const shown = useWebhookDeliveries(filters, { enabled });
  // Every one of its latest deliveries, whatever the list below is narrowed to, for the figures.
  const all = useWebhookDeliveries({ ...NO_DELIVERY_FILTERS, endpointId }, { enabled });
  const navigate = useNavigate();
  // A deleted endpoint has no page left: back to the list.
  const { actionsFor, dialogs, busyId } = useEndpointActions({
    onDeleted: () => void navigate('..', { relative: 'path' }),
  });

  const back = (
    <Link to=".." relative="path" className="link mt-6 inline-flex items-center gap-1 text-sm">
      <ArrowLeft /> {t('webhooks.webhooks.webhooks')}
    </Link>
  );
  if (endpoints.error)
    return (
      <>
        {back}
        <ErrorState error={endpoints.error} onRetry={() => void endpoints.refetch()} />
      </>
    );
  if (!endpoints.data)
    return (
      <>
        {back}
        <Loader variant="loading2" size="lg" block className="min-h-64" />
      </>
    );
  const endpoint = endpoints.data.find((item) => item.id === endpointId);
  if (!endpoint)
    return (
      <>
        {back}
        <EmptyState
          icon={Warning}
          title={t('webhooks.webhookDetailPage.noSuchEndpoint')}
          description={t('webhooks.webhookDetailPage.itMayBelongToAnother')}
        />
      </>
    );

  const active = endpoint.status === 'ACTIVE';
  const note = failureNote(endpoint);
  const actions = actionsFor(endpoint);
  const has = (id: string) => actions.find((action) => action.id === id);
  const test = has('test');
  const edit = has('edit');
  const power = has('power');
  // The rest sit behind ⋯; the page is already open.
  const more = actions.filter((action) => !['open', 'test', 'edit', 'power'].includes(action.id));

  return (
    <>
      {back}
      <PageHeader
        title={
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate font-mono text-xl" title={endpoint.url}>
              {endpoint.url}
            </span>
            <CopyButton value={endpoint.url} />
          </span>
        }
        description={endpoint.description ?? undefined}
        actions={
          <>
            {test && (
              <Button className="btn-ghost btn-sm" icon={PaperPlaneTilt} onClick={test.onSelect}>
                {test.label}
              </Button>
            )}
            {edit && (
              <Button
                className="btn-soft btn-primary btn-sm"
                icon={PencilSimple}
                onClick={edit.onSelect}
              >
                {edit.label}
              </Button>
            )}
            {power && (
              <Button
                className={active ? 'btn-ghost btn-sm text-error' : 'btn-primary btn-sm'}
                icon={Power}
                loading={busyId === endpoint.id}
                onClick={power.onSelect}
              >
                {power.label}
              </Button>
            )}
            <MoreMenu actions={more} label={t('webhooks.endpointList.moreActions')} />
          </>
        }
      />

      <div className="animate-reveal flex flex-col gap-4">
        {note && (
          <p role="note" className="alert alert-soft alert-warning text-sm">
            <Warning size={16} aria-hidden />
            {note}
          </p>
        )}
        {all.data && <WebhookStats deliveries={all.data} />}
        <Card bodyClassName="p-0">
          <dl className="divide-y divide-base-300">
            <Detail label={t('webhooks.webhookDetailPage.status')}>
              <EndpointStatus endpoint={endpoint} />
            </Detail>
            <Detail label={t('webhooks.webhookDetailPage.events')}>
              {eventsLabel(endpoint.eventTypes)}
            </Detail>
            {endpoint.failingSince && (
              <Detail label={t('webhooks.webhookDetailPage.failingSince')}>
                {fmtDateTime(endpoint.failingSince)}
              </Detail>
            )}
            <Detail label={t('webhooks.webhookDetailPage.added')}>
              {fmtDate(endpoint.createdAt)}
            </Detail>
          </dl>
        </Card>
        {/* Not "No deliveries yet" while they load or when they couldn't be read. */}
        {shown.error ? (
          <ErrorState error={shown.error} onRetry={() => void shown.refetch()} />
        ) : !shown.data ? (
          <Loader variant="loading2" size="lg" block className="min-h-40" />
        ) : (
          <DeliveryList
            deliveries={shown.data}
            loading={shown.isPlaceholderData}
            endpoints={endpoints.data}
            filters={filters}
            onFilter={setFilters}
            oneEndpoint
          />
        )}
      </div>
      {dialogs}
    </>
  );
}

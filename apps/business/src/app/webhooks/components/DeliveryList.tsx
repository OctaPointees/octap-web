import { Link } from 'react-router';
import { ArrowCounterClockwise, CaretRight, ShareNetwork } from 'phosphor-react';
import { Button, Modal, Select, useExitValue } from '@octap/shared/components';
import { CopyButton, Segmented } from '@/components/shared/Controls';
import { Card, EmptyState } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { campaignPath, memberPath, transactionsPath, voucherPath } from '@/app/organization/utils';
import { useCameFrom } from '@/app/workspace/cameFrom';
import { traceKeyOfEvent } from '@/app/trace/domain/trace';
import { useTraceLink, useTrailState } from '@/app/trace/hooks/useTraceLink';
import { relatedTo, type DeliveryFilters } from '../domain/deliveries';
import { fmtDateTime, fmtNumber, fmtRelative } from '@/utils/format';
import {
  DELIVERY_STATE,
  EVENT_TYPES,
  hostOf,
  lastResult,
  MAX_ATTEMPTS,
  type DeliveryFilter,
} from '../domain/webhooks';
import {
  useDeliveryAttempts,
  useReplayDelivery,
  type WebhookDeliveryAttempt,
  type WebhookDeliveryRecord,
  type WebhookEndpoint,
} from '../hooks/useWebhooks';
import { t } from '@octap/shared/i18n';

const FILTERS: { value: DeliveryFilter; label: string }[] = [
  {
    value: 'all',
    get label() {
      return t('webhooks.deliveryList.all');
    },
  },
  {
    value: 'failed',
    get label() {
      return t('webhooks.deliveryList.failed');
    },
  },
  {
    value: 'retrying',
    get label() {
      return t('webhooks.deliveryList.retrying');
    },
  },
  {
    value: 'delivered',
    get label() {
      return t('webhooks.deliveryList.delivered');
    },
  },
];

/** One HTTP attempt: what came back, how long it took, and the start of the answer. */
function AttemptRow({ attempt }: { attempt: WebhookDeliveryAttempt }) {
  // Core sets `error` on every failure: why no answer came, or `HTTP <status>`.
  const ok = !attempt.error;
  const result = attempt.responseStatus
    ? `HTTP ${attempt.responseStatus}`
    : t('webhooks.deliveryList.noResponse');
  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="w-6 text-xs opacity-60 tabular-nums">#{attempt.attemptNumber}</span>
        <span className={cn('badge badge-soft badge-sm', ok ? 'badge-success' : 'badge-error')}>
          {result}
        </span>
        <span className="text-xs opacity-60 tabular-nums">
          {t('webhooks.deliveryList.durationmsMs', {
            durationMs: fmtNumber(attempt.durationMs),
          })}
        </span>
        <span className="ml-auto text-xs opacity-60">{fmtDateTime(attempt.attemptedAt)}</span>
      </div>
      {attempt.responseStatus === null && attempt.error && (
        <p className="pl-9 text-xs break-words opacity-70">{attempt.error}</p>
      )}
      {attempt.responseBody && (
        <pre className="ml-9 max-h-32 overflow-auto rounded-field bg-base-200 p-2 font-mono text-xs break-all whitespace-pre-wrap">
          {attempt.responseBody}
        </pre>
      )}
    </li>
  );
}

/** A delivery's attempts, newest first. A replay counts from #1 again. */
function Attempts({ delivery }: { delivery: WebhookDeliveryRecord }) {
  const attempts = useDeliveryAttempts(delivery);
  return (
    <div className="flex flex-col gap-1">
      <span className="font-medium">{t('webhooks.deliveryList.attemptHistory')}</span>
      {attempts.isPending ? (
        <p className="text-xs opacity-60">{t('webhooks.deliveryList.loadingAttempts')}</p>
      ) : attempts.isError ? (
        <p className="text-xs text-error">
          {t('webhooks.deliveryList.couldntLoadTheAttempts')}{' '}
          <button type="button" className="link" onClick={() => void attempts.refetch()}>
            {t('webhooks.deliveryList.tryAgain')}
          </button>
        </p>
      ) : !attempts.data.length ? (
        <p className="text-xs opacity-60">{t('webhooks.deliveryList.notTriedYet')}</p>
      ) : (
        <ul className="divide-y divide-base-300">
          {attempts.data.map((attempt) => (
            <AttemptRow key={attempt.id} attempt={attempt} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** What the event is about, as links: its member, voucher, campaign, and the member's transactions. */
function RelatedRow({
  payload,
  row,
}: {
  payload: unknown;
  row: (label: string, value: React.ReactNode) => React.ReactNode;
}) {
  const { slug } = useOrganization();
  const traceTo = useTraceLink();
  const trailState = useTrailState();
  // The member's page comes back to this delivery.
  const cameFrom = useCameFrom();
  const about = relatedTo(payload);
  // Over this dialog: closing the trace comes back to it.
  const traceKey = traceKeyOfEvent(payload);
  const links = [
    about.memberId && {
      to: memberPath(slug, about.memberId),
      label: t('webhooks.deliveryList.member'),
      state: cameFrom,
    },
    about.memberId &&
      about.transactionId && {
        to: transactionsPath(slug, { member: about.memberId }),
        label: t('webhooks.deliveryList.membersTransactions'),
      },
    about.voucherId && {
      to: voucherPath(slug, about.voucherId),
      label: t('webhooks.deliveryList.voucher'),
    },
    about.campaignId && {
      to: campaignPath(slug, about.campaignId),
      label: t('webhooks.deliveryList.campaign'),
    },
    traceKey && {
      to: traceTo(traceKey),
      label: t('webhooks.deliveryList.traceThisEvent'),
      state: trailState,
    },
  ].filter((link) => !!link) as Array<{ to: string; label: string; state?: unknown }>;
  if (!links.length) return null;
  return row(
    t('webhooks.deliveryList.about'),
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {links.map((link) => (
        <Link key={link.label} className="link" to={link.to} state={link.state}>
          {link.label}
        </Link>
      ))}
    </span>,
  );
}

/** One delivery in full: where it went, how each try went, and the exact payload sent. */
function DeliveryDetails({
  delivery: requested,
  endpoint,
  replaying,
  onReplay,
  onClose,
}: {
  delivery: WebhookDeliveryRecord | null;
  endpoint: WebhookEndpoint | undefined;
  replaying: boolean;
  onReplay: (delivery: WebhookDeliveryRecord) => void;
  onClose: () => void;
}) {
  // Keeps showing the last delivery while the dialog animates out.
  const delivery = useExitValue(requested);
  const payload = delivery ? JSON.stringify(delivery.payload, null, 2) : '';
  const state = delivery ? DELIVERY_STATE[delivery.status] : undefined;
  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 py-1">
      <dt className="opacity-60">{label}</dt>
      <dd className="break-words">{value}</dd>
    </div>
  );

  return (
    <Modal
      open={!!requested}
      onOpenChange={(open) => !open && onClose()}
      title={delivery?.eventType ?? t('webhooks.deliveryList.delivery')}
      description={t('webhooks.deliveryList.whatOctapSentAndWhatCame')}
      footer={
        <>
          {delivery?.status === 'DEAD_LETTER' && (
            <Button className="btn-primary" loading={replaying} onClick={() => onReplay(delivery)}>
              <ArrowCounterClockwise size={16} className="mr-1.5" aria-hidden />{' '}
              {t('webhooks.deliveryList.sendAgain')}
            </Button>
          )}
          <Button className="btn-ghost" onClick={onClose}>
            {t('webhooks.deliveryList.close')}
          </Button>
        </>
      }
    >
      {delivery && state && (
        <div className="flex flex-col gap-4 text-sm">
          <dl>
            {row(
              t('webhooks.deliveryList.status'),
              <span className={cn('badge badge-soft badge-sm whitespace-nowrap', state.tone)}>
                {state.label}
              </span>,
            )}
            {row(
              t('webhooks.deliveryList.endpoint'),
              <code className="font-mono">
                {endpoint?.url ?? t('webhooks.deliveryList.unknown')}
              </code>,
            )}
            {row(
              t('webhooks.deliveryList.attempts'),
              t('webhooks.deliveryList.attemptsOf', {
                n: fmtNumber(delivery.attemptCount),
                max: MAX_ATTEMPTS,
              }),
            )}
            {row(t('webhooks.deliveryList.lastResult'), lastResult(delivery))}
            {delivery.status === 'PENDING' &&
              row(t('webhooks.deliveryList.nextTry'), fmtRelative(delivery.nextAttemptAt))}
            <RelatedRow payload={delivery.payload} row={row} />
            {row(
              t('webhooks.deliveryList.eventId'),
              <code className="font-mono text-xs">{delivery.eventId}</code>,
            )}
            {row(t('webhooks.deliveryList.created'), fmtDateTime(delivery.createdAt))}
          </dl>
          <Attempts delivery={delivery} />
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{t('webhooks.deliveryList.payload')}</span>
              <CopyButton value={payload} />
            </div>
            <pre className="max-h-80 overflow-auto rounded-field bg-base-200 p-3 font-mono text-xs">
              {payload}
            </pre>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** How many of the newest deliveries the Webhooks page shows, besides the failed ones. */
const BRIEF_LATEST = 5;

/**
 * The latest deliveries (100), newest first: every endpoint's or one's, every event type or one,
 * then by outcome. All of it is in the URL, the open delivery too, so a link can show it (D-14). A
 * failed one, that gave up after every retry, can be sent again with the same event ID.
 */
export function DeliveryList({
  deliveries,
  loading,
  endpoints,
  filters,
  onFilter,
  oneEndpoint = false,
  brief = false,
}: {
  deliveries: WebhookDeliveryRecord[];
  loading: boolean;
  endpoints: WebhookEndpoint[];
  filters: DeliveryFilters;
  onFilter: (next: DeliveryFilters) => void;
  /** On an endpoint's own page: its deliveries only, with no endpoint to choose. */
  oneEndpoint?: boolean;
  /**
   * On the Webhooks page: the latest few and every failed one, with no filters. An endpoint's own
   * page lists all of its deliveries.
   */
  brief?: boolean;
}) {
  const replay = useReplayDelivery();
  const filter = filters.status;
  const setFilter = (status: DeliveryFilter) => onFilter({ ...filters, status });
  const openId = filters.deliveryId || null;
  const setOpenId = (deliveryId: string | null) =>
    onFilter({ ...filters, deliveryId: deliveryId ?? '' });
  const narrowed = !!((!oneEndpoint && filters.endpointId) || filters.eventType);
  // An endpoint that takes only some events offers only those (and its test events).
  const subscribed = endpoints.find((endpoint) => endpoint.id === filters.endpointId)?.eventTypes;
  const eventChoices = subscribed
    ? EVENT_TYPES.filter(
        ({ type }) =>
          type === 'webhook.test' || subscribed.includes(type) || type === filters.eventType,
      )
    : EVENT_TYPES;
  const endpointOf = (id: string) => endpoints.find((endpoint) => endpoint.id === id);
  const counts: Record<DeliveryFilter, number> = { all: 0, failed: 0, retrying: 0, delivered: 0 };
  for (const delivery of deliveries) {
    counts.all += 1;
    counts[DELIVERY_STATE[delivery.status].filter] += 1;
  }
  const shown = brief
    ? deliveries.filter(
        (delivery, index) => index < BRIEF_LATEST || delivery.status === 'DEAD_LETTER',
      )
    : deliveries.filter(
        (delivery) => filter === 'all' || DELIVERY_STATE[delivery.status].filter === filter,
      );
  // The Webhooks page narrows with the tabs and the selects below them; an endpoint's own page
  // keeps its event select and tabs on the title's line.
  const toolbar = !brief && !oneEndpoint && (deliveries.length > 0 || narrowed);
  const outcomes = (
    <Segmented
      value={filter}
      onValueChange={setFilter}
      options={FILTERS.map(({ value, label }) => ({
        value,
        label: (
          <>
            {label}
            <span className="text-xs opacity-70 tabular-nums">{counts[value]}</span>
          </>
        ),
      }))}
    />
  );
  // Each event with how many of these deliveries it has; "All events" first.
  const eventSelect = (
    <Select
      size="sm"
      className="w-60"
      label={t('webhooks.deliveryList.event')}
      filterDefault=""
      value={filters.eventType}
      onValueChange={(eventType) => onFilter({ ...filters, eventType, deliveryId: '' })}
      options={[
        { value: '', label: t('webhooks.deliveryList.allEvents') },
        ...eventChoices.map(({ type }) => ({
          value: type,
          label: type,
          hint: fmtNumber(deliveries.filter((delivery) => delivery.eventType === type).length),
        })),
      ]}
    />
  );
  const headerFilters = oneEndpoint && (deliveries.length > 0 || narrowed) && (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {loading && <span className="loading loading-spinner loading-xs opacity-60" />}
      {eventSelect}
      {outcomes}
    </div>
  );
  // Looked up again on every render, so the dialog shows a replay's new status.
  const open = deliveries.find((delivery) => delivery.id === openId) ?? null;
  const sendAgain = (delivery: WebhookDeliveryRecord) => replay.mutate(delivery.id);

  return (
    <Card
      title={t('webhooks.deliveryList.recentDeliveries')}
      bodyClassName="p-0 pt-3"
      actions={(toolbar && outcomes) || headerFilters}
    >
      {toolbar && (
        <div className="flex flex-wrap items-end gap-3 px-5 pb-3">
          {!oneEndpoint && (
            <label className="flex flex-col gap-1 text-xs">
              {t('webhooks.deliveryList.endpoint')}
              <Select
                size="sm"
                className="w-64"
                label={t('webhooks.deliveryList.endpoint')}
                filterDefault=""
                value={filters.endpointId}
                onValueChange={(endpointId) => onFilter({ ...filters, endpointId, deliveryId: '' })}
                options={[
                  { value: '', label: t('webhooks.deliveryList.allEndpoints') },
                  ...endpoints.map((endpoint) => ({
                    value: endpoint.id,
                    label: endpoint.description
                      ? `${endpoint.description} (${hostOf(endpoint.url)})`
                      : hostOf(endpoint.url),
                  })),
                ]}
              />
            </label>
          )}
          <label className="flex flex-col gap-1 text-xs">
            {t('webhooks.deliveryList.event')}
            {eventSelect}
          </label>
          {narrowed && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() =>
                onFilter({
                  ...filters,
                  endpointId: oneEndpoint ? filters.endpointId : '',
                  eventType: '',
                  deliveryId: '',
                })
              }
            >
              {t('webhooks.deliveryList.clear')}
            </button>
          )}
          {loading && <span className="loading loading-spinner loading-xs mb-2 opacity-60" />}
        </div>
      )}
      {!deliveries.length && !narrowed ? (
        <EmptyState
          icon={ShareNetwork}
          title={t('webhooks.deliveryList.noDeliveriesYet')}
          description={t('webhooks.deliveryList.eachEventOctapSendsToYour')}
        />
      ) : !shown.length ? (
        <p className="border-t border-base-300 px-5 py-8 text-center text-sm opacity-60">
          {loading
            ? t('webhooks.deliveryList.loadingDeliveries')
            : !deliveries.length
              ? t('webhooks.deliveryList.noDeliveriesMatchTheseFilters')
              : t('webhooks.deliveryList.noValueDeliveriesAmongTheLatest', {
                  value: FILTERS.find((item) => item.value === filter)!.label.toLowerCase(),
                  length: fmtNumber(deliveries.length),
                })}
        </p>
      ) : (
        <ul className="divide-y divide-base-300 border-t border-base-300">
          {shown.map((delivery) => {
            const state = DELIVERY_STATE[delivery.status];
            const endpoint = endpointOf(delivery.endpointId);
            return (
              <li
                key={delivery.id}
                className="flex items-center gap-3 px-5 py-2.5 hover:bg-base-200/60"
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left outline-none focus-visible:underline"
                  onClick={() => setOpenId(delivery.id)}
                >
                  <span
                    className={cn(
                      'badge badge-soft badge-sm min-w-20 shrink-0 whitespace-nowrap',
                      state.tone,
                    )}
                  >
                    {state.label}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm">{delivery.eventType}</span>
                    <span className="block truncate text-xs opacity-60">
                      {endpoint ? hostOf(endpoint.url) : t('webhooks.deliveryList.unknownEndpoint')}
                      , {lastResult(delivery)}
                      {delivery.attemptCount > 1 &&
                        t('webhooks.deliveryList.attemptcountOfMaxAttemptsTries', {
                          attemptCount: fmtNumber(delivery.attemptCount),
                          MAX_ATTEMPTS: MAX_ATTEMPTS,
                        })}
                    </span>
                  </span>
                  <span className="hidden w-24 shrink-0 text-right text-xs opacity-60 sm:block">
                    {fmtRelative(delivery.updatedAt)}
                  </span>
                </button>
                {delivery.status === 'DEAD_LETTER' ? (
                  <Button
                    className="btn-ghost btn-xs shrink-0"
                    loading={replay.isPending && replay.variables === delivery.id}
                    onClick={() => sendAgain(delivery)}
                  >
                    {t('webhooks.deliveryList.sendAgain')}
                  </Button>
                ) : (
                  <CaretRight size={14} className="shrink-0 opacity-40" aria-hidden />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {brief && deliveries.length > shown.length && (
        <p className="border-t border-base-300 px-5 py-3 text-xs opacity-60">
          {t('webhooks.deliveryList.latestAndFailedOnly', { count: BRIEF_LATEST })}
        </p>
      )}

      <DeliveryDetails
        delivery={open}
        endpoint={open ? endpointOf(open.endpointId) : undefined}
        replaying={replay.isPending && replay.variables === open?.id}
        onReplay={sendAgain}
        onClose={() => setOpenId(null)}
      />
    </Card>
  );
}

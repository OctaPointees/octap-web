import { WEBHOOK_EVENT_TYPES } from '@octap/contracts';
import type { DeliveryFilter } from './webhooks';

/**
 * The deliveries the Webhooks page shows, kept in the URL so a link can open them (D-14):
 * `?endpoint=` and `?event=` narrow what Core sends, `?status=` picks an outcome tab, and
 * `?delivery=` opens one delivery.
 */
export interface DeliveryFilters {
  endpointId: string;
  eventType: string;
  status: DeliveryFilter;
  deliveryId: string;
}

export const NO_DELIVERY_FILTERS: DeliveryFilters = {
  endpointId: '',
  eventType: '',
  status: 'all',
  deliveryId: '',
};

export const DELIVERY_PARAMS = ['endpoint', 'event', 'status', 'delivery'] as const;
export type DeliveryParam = (typeof DELIVERY_PARAMS)[number];

/** How many of the newest deliveries the page asks for; Core allows up to 200. */
export const DELIVERY_PAGE = 100;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OUTCOMES: readonly DeliveryFilter[] = ['failed', 'retrying', 'delivered'];
/** Whether an id from a URL can be one Core gave: anything else is refused, so it isn't asked. */
export const isId = (value: string) => UUID.test(value);
const id = (value: string | undefined) => (value && UUID.test(value) ? value : '');

/** A link's filters. Anything Core would refuse is dropped, not sent. */
export function readDeliveryFilters(
  values: Partial<Record<DeliveryParam, string>>,
): DeliveryFilters {
  const event = values.event ?? '';
  const status = (values.status ?? '').toLowerCase() as DeliveryFilter;
  return {
    endpointId: id(values.endpoint),
    eventType: (WEBHOOK_EVENT_TYPES as readonly string[]).includes(event) ? event : '',
    status: OUTCOMES.includes(status) ? status : 'all',
    deliveryId: id(values.delivery),
  };
}

export function deliveryParams(filters: DeliveryFilters): Record<DeliveryParam, string> {
  return {
    endpoint: filters.endpointId,
    event: filters.eventType,
    status: filters.status === 'all' ? '' : filters.status,
    delivery: filters.deliveryId,
  };
}

/**
 * What to ask Core for. The outcome stays on this side: the tabs count every outcome among the
 * deliveries shown.
 */
export function deliveryQuery(filters: DeliveryFilters) {
  return {
    ...(filters.endpointId && { endpointId: filters.endpointId }),
    ...(filters.eventType && { eventType: filters.eventType }),
    limit: String(DELIVERY_PAGE),
  };
}

export interface DeliverySubject {
  memberId: string | null;
  voucherId: string | null;
  campaignId: string | null;
  transactionId: string | null;
}

/**
 * The member, voucher, campaign and transaction an event's payload names, so the delivery can
 * link to them. Reads the event's `data`, or the payload itself when it has none.
 */
export function relatedTo(payload: unknown): DeliverySubject {
  const record = (value: unknown): Record<string, unknown> | null =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  const outer = record(payload);
  const data = record(outer?.data) ?? outer;
  const text = (key: string) => {
    const value = data?.[key];
    return typeof value === 'string' && value ? value : null;
  };
  return {
    memberId: text('organizationEndUserId'),
    voucherId: text('voucherId'),
    campaignId: text('campaignId'),
    transactionId: text('transactionId'),
  };
}

/** Core's delivery worker looks for due deliveries this often (`WEBHOOK_DELIVERY_POLL_INTERVAL_MS`). */
const WORKER_POLL_MS = 3_000;
/** The soonest the list reloads while a delivery is due: about when the worker has sent it. */
export const DELIVERY_POLL_MIN_MS = 2_000;
/** The longest it waits while some delivery is still pending, however far off its next try. */
export const DELIVERY_POLL_MAX_MS = 15_000;

/**
 * When to read the delivery list again, or `false` while none is pending. A new delivery is due at
 * once and the worker sends it within a few seconds, so the list reloads every 2 seconds until its
 * outcome shows, instead of 15. A retry waits for its `nextAttemptAt`: the list reloads just after
 * the worker's next look past it, and at least every 15 seconds. Core sends no event when a delivery
 * settles, so without this the outcome only showed on a reload of the page.
 */
export function nextDeliveryPoll(
  deliveries: readonly { status: string; nextAttemptAt?: string }[] | undefined,
  now = Date.now(),
): number | false {
  const pending = deliveries?.filter((delivery) => delivery.status === 'PENDING') ?? [];
  if (pending.length === 0) return false;
  const due = Math.min(
    ...pending.map((delivery) => {
      const at = delivery.nextAttemptAt ? Date.parse(delivery.nextAttemptAt) : Number.NaN;
      return Number.isNaN(at) ? now : at;
    }),
  );
  const wait = due + WORKER_POLL_MS - now;
  return Math.min(Math.max(wait, DELIVERY_POLL_MIN_MS), DELIVERY_POLL_MAX_MS);
}

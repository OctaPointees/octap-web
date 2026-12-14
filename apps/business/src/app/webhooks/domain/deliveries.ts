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

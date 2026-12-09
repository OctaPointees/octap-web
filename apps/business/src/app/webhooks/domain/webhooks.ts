import {
  WEBHOOK_EVENT_TYPES,
  WEBHOOK_LEGACY_SIGNATURE_HEADER,
  WEBHOOK_SECRET_GRACE_HOURS,
  WEBHOOK_SIGNATURE_HEADER,
  type WebhookEventType,
} from '@octap/contracts';
import type { WebhookDeliveryRecord } from '../hooks/useWebhooks';

/**
 * What each event OctaP delivers means. Typed by Core's `WebhookEventType`, so a type a newer
 * `@octap/contracts` adds fails the build until it is described here.
 */
const EVENT_MEANINGS: Record<WebhookEventType, string> = {
  'credits.earned': 'A member earned points; on its way to the chain',
  'credits.earn.confirmed': 'Points a member earned are on-chain',
  'credits.earn.failed': 'Points a member earned could not be issued',
  'credits.redemption.confirmed': 'A member spent points',
  'credits.redemption.failed': 'A spend of points will never go through; the points are back',
  'credits.reversed': 'A transaction was reversed',
  'voucher.granted': 'A member got a voucher: claimed, granted or reissued',
  'voucher.redeemed': 'A member used a voucher',
  'voucher.created': 'A voucher draft was created',
  'voucher.submitted': 'A draft was sent to the Owner for approval',
  'voucher.returned': 'A draft came back: rejected, or taken back',
  'voucher.activated': 'A voucher went live, or was resumed',
  'voucher.publish.failed': 'A voucher could not be published on-chain',
  'voucher.paused': 'A voucher was paused',
  'voucher.archived': 'An imported draft was archived',
  'voucher.expired': "A voucher's claim window closed",
  'voucher.member_expired': "A member's voucher passed its use-by date unused",
  'voucher.member_expiring': "A member's unused voucher expires within 3 days",
  'budget.low': 'The points budget is running low',
  'budget.topped_up': 'A budget top-up was applied',
  'budget.top_up.failed': 'An approved budget top-up could not be applied',
  'program.provisioned': 'The loyalty program was set up',
  'program.provision.failed': 'The program could not be set up',
  'program.earn_rate.changed': 'A new earn rate was applied',
  'program.earn_rate.failed': 'An approved earn rate could not be applied',
  'program.rules.scheduled': 'A change to the points rules was announced, with its date',
  'program.rules.changed': 'A new version of the points rules took effect',
  'program.rules.failed': 'A change to the points rules could not be applied',
  'license.usage_threshold': "This month's transactions reached 80% or 100% of the license",
  'license.expiry_notice': 'The license is ending, in its grace period, or expired',
  'license.activated': 'A license order was paid and started',
  'license.renewed': 'A renewal was paid',
  'license.upgraded': 'An upgrade was paid',
  'license.payment_needs_attention': "A transfer couldn't pay an order",
  'membership.level.changed': "A member's level changed",
  'membership.settings.changed': 'The Owner saved the membership settings',
  'member.created': 'A customer joined the program for the first time',
  'webhook.test': 'A test sent from this page, with its message. Nothing happened.',
};

/** Every event OctaP delivers, in Core's order, with what it means. */
export const EVENT_TYPES = WEBHOOK_EVENT_TYPES.map((type) => ({
  type,
  meaning: EVENT_MEANINGS[type],
}));

/** The events an endpoint can choose. A test event always goes through, so it isn't one of them. */
export const SUBSCRIBABLE_EVENT_TYPES = EVENT_TYPES.filter(({ type }) => type !== 'webhook.test');

/** How an endpoint's events read in a list: every event, or how many it chose. */
export function eventsLabel(eventTypes: readonly string[] | null) {
  if (!eventTypes) return 'All events';
  const chosen = eventTypes.filter((type) => type !== 'webhook.test').length;
  return chosen === 1 ? '1 event' : `${chosen} events`;
}

/**
 * The `eventTypes` to send for a choice: `null` for every event, else the chosen ones in Core's
 * order. Choosing every event is the same as all, so it is sent as `null` and later events reach
 * the endpoint too.
 */
export function eventTypesFor(
  all: boolean,
  chosen: ReadonlySet<string>,
): WebhookEventType[] | null {
  const picked = SUBSCRIBABLE_EVENT_TYPES.map(({ type }) => type).filter((type) =>
    chosen.has(type),
  );
  return all || picked.length === SUBSCRIBABLE_EVENT_TYPES.length ? null : picked;
}

/** Which events an endpoint receives: every one, or the ones chosen here. */
export interface EventChoice {
  all: boolean;
  chosen: ReadonlySet<string>;
}

/** The choice for an endpoint's current `eventTypes`; `null` is every event. */
export const choiceOf = (eventTypes: readonly string[] | null | undefined): EventChoice => ({
  all: !eventTypes,
  chosen: new Set(eventTypes ?? []),
});

/** An error for a choice Core would refuse: choosing only some events, but none. */
export const choiceError = (choice: EventChoice) =>
  !choice.all && !SUBSCRIBABLE_EVENT_TYPES.some(({ type }) => choice.chosen.has(type))
    ? 'Choose at least one event.'
    : undefined;

/**
 * How many times Core tries a delivery before giving up on it (`DEAD_LETTER`): the first try, then
 * after 1, 5 and 30 minutes, 2, 5 and 10 hours, and a day twice. About 2.7 days in all.
 */
export const MAX_ATTEMPTS = 9;

/** The headers Core sends with every delivery. */
export const DELIVERY_HEADERS = [
  {
    name: WEBHOOK_SIGNATURE_HEADER,
    meaning: `t=<unix seconds>,v1=<hex>: HMAC-SHA256 of "<t>.<raw body>" with your signing secret. For ${WEBHOOK_SECRET_GRACE_HOURS} hours after a new secret, a second v1 is signed with the old one.`,
  },
  { name: 'x-octap-timestamp', meaning: 'The same t, the time it was sent.' },
  {
    name: 'x-octap-event-id',
    meaning: 'The same on every retry and replay. Use it to skip repeats.',
  },
  { name: 'x-octap-event-type', meaning: 'One of the events below.' },
  {
    name: WEBHOOK_LEGACY_SIGNATURE_HEADER,
    meaning:
      'The older signature: HMAC-SHA256 of the raw body alone, with no time. It will be removed in a coming release.',
  },
];

export type DeliveryFilter = 'all' | 'failed' | 'retrying' | 'delivered';

export const DELIVERY_STATE: Record<
  WebhookDeliveryRecord['status'],
  { label: string; tone: string; filter: Exclude<DeliveryFilter, 'all'> }
> = {
  DELIVERED: { label: 'Delivered', tone: 'badge-success', filter: 'delivered' },
  PENDING: { label: 'Retrying', tone: 'badge-warning', filter: 'retrying' },
  DEAD_LETTER: { label: 'Failed', tone: 'badge-error', filter: 'failed' },
};

/** The host of an endpoint URL, for tight spaces. Falls back to the URL itself. */
export function hostOf(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** Core accepts any http(s) URL. Plain http is allowed for testing but sends events unencrypted. */
export function checkUrl(value: string): { error?: string; warning?: string } {
  const url = value.trim();
  if (!url) return { error: 'Enter the URL OctaP should send events to.' };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { error: 'Enter a full URL, starting with https://' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')
    return { error: 'The URL must start with https:// or http://' };
  if (parsed.protocol === 'http:')
    return { warning: 'Plain http sends events unencrypted. Use https outside of testing.' };
  return {};
}

/** What the last attempt got back: an HTTP status, an error, or nothing yet. */
export function lastResult(delivery: WebhookDeliveryRecord) {
  if (delivery.lastResponseStatus) return `HTTP ${delivery.lastResponseStatus}`;
  if (delivery.lastError) return delivery.lastError;
  return delivery.status === 'DELIVERED' ? 'OK' : 'No response yet';
}

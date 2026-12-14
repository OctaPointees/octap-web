import {
  WEBHOOK_AUTO_DISABLE_AFTER_HOURS,
  WEBHOOK_EVENT_TYPES,
  WEBHOOK_LEGACY_SIGNATURE_HEADER,
  WEBHOOK_SECRET_GRACE_HOURS,
  WEBHOOK_SIGNATURE_HEADER,
  type WebhookEventType,
} from '@octap/contracts';
import type { WebhookDeliveryRecord, WebhookEndpoint } from '../hooks/useWebhooks';
import { fmtDateTime } from '@/utils/format';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

/**
 * What each event OctaP delivers means. Typed by Core's `WebhookEventType`, so a type a newer
 * `@octap/contracts` adds fails the build until it is described here.
 */
const EVENT_MEANINGS: Record<WebhookEventType, string> = {
  get 'credits.earned'() {
    return t('webhooks.webhooks.aMemberEarnedPointsOnIts');
  },

  get 'credits.earn.confirmed'() {
    return t('webhooks.webhooks.earnedPointsVerified');
  },

  get 'credits.earn.failed'() {
    return t('webhooks.webhooks.pointsAMemberEarnedCouldNot');
  },

  get 'credits.redemption.confirmed'() {
    return t('webhooks.webhooks.aMemberSpentPoints');
  },

  get 'credits.redemption.failed'() {
    return t('webhooks.webhooks.aSpendOfPointsWillNever');
  },

  get 'credits.reversed'() {
    return t('webhooks.webhooks.aTransactionWasReversed');
  },

  get 'voucher.granted'() {
    return t('webhooks.webhooks.aMemberGotAVoucherClaimed');
  },

  get 'voucher.redeemed'() {
    return t('webhooks.webhooks.aMemberUsedAVoucher');
  },

  get 'voucher.created'() {
    return t('webhooks.webhooks.aVoucherDraftWasCreated');
  },

  get 'voucher.submitted'() {
    return t('webhooks.webhooks.aDraftWasSentToThe');
  },

  get 'voucher.returned'() {
    return t('webhooks.webhooks.aDraftCameBackRejectedOr');
  },

  get 'voucher.activated'() {
    return t('webhooks.webhooks.aVoucherWentLiveOrWas');
  },

  get 'voucher.publish.failed'() {
    return t('webhooks.webhooks.aVoucherCouldNotGoLive');
  },

  get 'voucher.paused'() {
    return t('webhooks.webhooks.aVoucherWasPaused');
  },

  get 'voucher.archived'() {
    return t('webhooks.webhooks.anImportedDraftWasArchived');
  },

  get 'voucher.expired'() {
    return t('webhooks.webhooks.aVouchersClaimWindowClosed');
  },

  get 'voucher.member_expired'() {
    return t('webhooks.webhooks.aMembersVoucherPassedItsUse');
  },

  get 'voucher.member_expiring'() {
    return t('webhooks.webhooks.aMembersUnusedVoucherExpiresWithin');
  },

  get 'budget.low'() {
    return t('webhooks.webhooks.thePointsBudgetIsRunningLow');
  },

  get 'budget.topped_up'() {
    return t('webhooks.webhooks.aBudgetTopUpWasApplied');
  },

  get 'budget.top_up.failed'() {
    return t('webhooks.webhooks.anApprovedBudgetTopUpCould');
  },

  get 'program.provisioned'() {
    return t('webhooks.webhooks.theLoyaltyProgramWasSetUp');
  },

  get 'program.provision.failed'() {
    return t('webhooks.webhooks.theProgramCouldNotBeSet');
  },

  get 'program.earn_rate.changed'() {
    return t('webhooks.webhooks.aNewEarnRateWasApplied');
  },

  get 'program.earn_rate.failed'() {
    return t('webhooks.webhooks.anApprovedEarnRateCouldNot');
  },

  get 'program.rules.scheduled'() {
    return t('webhooks.webhooks.aChangeToThePointsRules');
  },

  get 'program.rules.changed'() {
    return t('webhooks.webhooks.aNewVersionOfThePoints');
  },

  get 'program.rules.failed'() {
    return t('webhooks.webhooks.aChangeToThePointsRules2');
  },

  get 'license.usage_threshold'() {
    return t('webhooks.webhooks.thisMonthsTransactionsReached80Or');
  },

  get 'license.expiry_notice'() {
    return t('webhooks.webhooks.theLicenseIsEndingInIts');
  },

  get 'license.activated'() {
    return t('webhooks.webhooks.aLicenseOrderWasPaidAnd');
  },

  get 'license.renewed'() {
    return t('webhooks.webhooks.aRenewalWasPaid');
  },

  get 'license.upgraded'() {
    return t('webhooks.webhooks.anUpgradeWasPaid');
  },

  get 'license.payment_needs_attention'() {
    return t('webhooks.webhooks.aTransferCouldntPayAnOrder');
  },

  get 'membership.level.changed'() {
    return t('webhooks.webhooks.aMembersLevelChanged');
  },

  get 'membership.settings.changed'() {
    return t('webhooks.webhooks.theOwnerSavedTheMembershipSettings');
  },

  get 'member.created'() {
    return t('webhooks.webhooks.aCustomerJoinedTheProgramFor');
  },

  get 'activity.unrecognised'() {
    return t('webhooks.webhooks.aCustomersPointsOrVoucherWereUsedOutside');
  },

  get 'webhook.test'() {
    return t('webhooks.webhooks.aTestSentFromThisPage');
  },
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
  if (!eventTypes) return t('webhooks.webhooks.allEvents');
  const chosen = eventTypes.filter((type) => type !== 'webhook.test').length;
  return countOf(chosen, 'event');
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
    ? t('webhooks.webhooks.chooseAtLeastOneEvent')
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
    get meaning() {
      return t('webhooks.webhooks.tUnixSecondsV1HexHmac', {
        WEBHOOK_SECRET_GRACE_HOURS: WEBHOOK_SECRET_GRACE_HOURS,
      });
    },
  },
  {
    name: 'x-octap-timestamp',
    get meaning() {
      return t('webhooks.webhooks.theSameTTheTimeIt');
    },
  },
  {
    name: 'x-octap-event-id',
    get meaning() {
      return t('webhooks.webhooks.theSameOnEveryRetryAnd');
    },
  },
  {
    name: 'x-octap-event-type',
    get meaning() {
      return t('webhooks.webhooks.oneOfTheEventsBelow');
    },
  },
  {
    name: WEBHOOK_LEGACY_SIGNATURE_HEADER,
    get meaning() {
      return t('webhooks.webhooks.theOlderSignatureHmacSha256Of');
    },
  },
];

export type DeliveryFilter = 'all' | 'failed' | 'retrying' | 'delivered';

export const DELIVERY_STATE: Record<
  WebhookDeliveryRecord['status'],
  { label: string; tone: string; filter: Exclude<DeliveryFilter, 'all'> }
> = {
  DELIVERED: {
    get label() {
      return t('webhooks.webhooks.delivered');
    },

    tone: 'badge-success',
    filter: 'delivered',
  },
  PENDING: {
    get label() {
      return t('webhooks.webhooks.retrying');
    },

    tone: 'badge-warning',
    filter: 'retrying',
  },
  DEAD_LETTER: {
    get label() {
      return t('webhooks.webhooks.failed');
    },

    tone: 'badge-error',
    filter: 'failed',
  },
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
  if (!url) return { error: t('webhooks.webhooks.enterTheUrlOctapShouldSend') };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { error: t('webhooks.webhooks.enterAFullUrlStartingWith') };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')
    return { error: t('webhooks.webhooks.theUrlMustStartWithHttps') };
  if (parsed.protocol === 'http:')
    return { warning: t('webhooks.webhooks.plainHttpSendsEventsUnencryptedUse') };
  return {};
}

/** What the last attempt got back: an HTTP status, an error, or nothing yet. */
export function lastResult(delivery: WebhookDeliveryRecord) {
  if (delivery.lastResponseStatus) return `HTTP ${delivery.lastResponseStatus}`;
  if (delivery.lastError) return delivery.lastError;
  return delivery.status === 'DELIVERED' ? 'OK' : t('webhooks.webhooks.noResponseYet');
}

/**
 * Why an endpoint needs a look: OctaP turned it off after its deliveries kept failing, or they are
 * failing now and it will be turned off unless one gets through.
 */
export function failureNote(endpoint: WebhookEndpoint) {
  if (endpoint.status === 'DISABLED' && endpoint.disabledReason === 'FAILING')
    return t('webhooks.endpointList.turnedOffByOctapItsDeliveries', {
      WEBHOOK_AUTO_DISABLE_AFTER_HOURS: WEBHOOK_AUTO_DISABLE_AFTER_HOURS,
    });
  if (endpoint.status === 'ACTIVE' && endpoint.failingSince)
    return t('webhooks.endpointList.failingSinceFailingsinceOctapTurnsIt', {
      failingSince: fmtDateTime(endpoint.failingSince),
      WEBHOOK_AUTO_DISABLE_AFTER_HOURS: WEBHOOK_AUTO_DISABLE_AFTER_HOURS,
    });
  return null;
}

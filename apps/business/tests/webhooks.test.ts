import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { WEBHOOK_EVENT_TYPES } from '@octap/contracts';
import {
  EVENT_TYPES,
  eventsLabel,
  eventTypesFor,
  MAX_ATTEMPTS,
  SUBSCRIBABLE_EVENT_TYPES,
} from '../src/app/webhooks/domain/webhooks.ts';
import {
  deliveryParams,
  deliveryQuery,
  NO_DELIVERY_FILTERS,
  readDeliveryFilters,
  relatedTo,
} from '../src/app/webhooks/domain/deliveries.ts';

describe('webhook events', () => {
  it('describes every event Core delivers, in its order', () => {
    assert.deepEqual(
      EVENT_TYPES.map(({ type }) => type),
      [...WEBHOOK_EVENT_TYPES],
    );
    for (const { type, meaning } of EVENT_TYPES) assert.ok(meaning, type);
  });

  it('offers every event but the test one to choose', () => {
    assert.equal(SUBSCRIBABLE_EVENT_TYPES.length, WEBHOOK_EVENT_TYPES.length - 1);
    assert.ok(!SUBSCRIBABLE_EVENT_TYPES.some(({ type }) => type === 'webhook.test'));
  });

  it('tries a delivery 9 times: once, then after each of 8 waits', () => {
    assert.equal(MAX_ATTEMPTS, 9);
  });
});

describe('choosing an endpoint’s events', () => {
  it('sends null for every event', () => {
    assert.equal(eventTypesFor(true, new Set(['credits.earned'])), null);
  });

  it('sends the chosen events in Core’s order, without unknown ones', () => {
    assert.deepEqual(
      eventTypesFor(false, new Set(['voucher.redeemed', 'credits.earned', 'nope.unknown'])),
      ['credits.earned', 'voucher.redeemed'],
    );
  });

  it('sends null once every event is chosen, so later ones arrive too', () => {
    const every = new Set(SUBSCRIBABLE_EVENT_TYPES.map(({ type }) => type));
    assert.equal(eventTypesFor(false, every), null);
  });

  it('sends an empty list for none, which the form refuses before Core does', () => {
    assert.deepEqual(eventTypesFor(false, new Set()), []);
  });

  it('labels an endpoint by its events', () => {
    assert.equal(eventsLabel(null), 'All events');
    assert.equal(eventsLabel(['credits.earned']), '1 event');
    assert.equal(eventsLabel(['credits.earned', 'voucher.redeemed', 'webhook.test']), '2 events');
  });
});

const endpoint = '3f2a1b9c-0d4e-4f5a-8b6c-7d8e9f0a1b2c';
const delivery = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

describe('delivery filters in the URL (D-14)', () => {
  it('reads a link to one endpoint, one event type, one outcome and one delivery', () => {
    assert.deepEqual(
      readDeliveryFilters({ endpoint, event: 'credits.earned', status: 'failed', delivery }),
      { endpointId: endpoint, eventType: 'credits.earned', status: 'failed', deliveryId: delivery },
    );
  });

  it('drops what Core would refuse, rather than sending it', () => {
    assert.deepEqual(
      readDeliveryFilters({
        endpoint: 'not-an-id',
        event: 'no.such.event',
        status: 'lost',
        delivery: 'x',
      }),
      NO_DELIVERY_FILTERS,
    );
  });

  it('round-trips, and leaves out what does not narrow', () => {
    const filters = readDeliveryFilters({ endpoint, event: 'webhook.test', status: 'retrying' });
    assert.deepEqual(readDeliveryFilters(deliveryParams(filters)), filters);
    assert.deepEqual(deliveryParams(NO_DELIVERY_FILTERS), {
      endpoint: '',
      event: '',
      status: '',
      delivery: '',
    });
  });

  it('asks Core for one endpoint and one event type, and the latest 100', () => {
    assert.deepEqual(deliveryQuery(NO_DELIVERY_FILTERS), { limit: '100' });
    assert.deepEqual(
      deliveryQuery({ ...NO_DELIVERY_FILTERS, endpointId: endpoint, eventType: 'credits.earned' }),
      { endpointId: endpoint, eventType: 'credits.earned', limit: '100' },
    );
    // The outcome tabs count every outcome, so the outcome is narrowed here, not by Core.
    assert.equal('status' in deliveryQuery({ ...NO_DELIVERY_FILTERS, status: 'failed' }), false);
  });
});

describe('what a delivery is about (D-14)', () => {
  const member = '11111111-2222-4333-8444-555555555555';
  const voucher = '66666666-7777-4888-9999-aaaaaaaaaaaa';
  const campaign = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';

  it('finds the member, voucher and campaign an event names', () => {
    assert.deepEqual(
      relatedTo({
        type: 'credits.earned',
        data: { organizationEndUserId: member, campaignId: campaign, transactionId: 'tx-1' },
      }),
      { memberId: member, voucherId: null, campaignId: campaign, transactionId: 'tx-1' },
    );
    assert.deepEqual(relatedTo({ voucherId: voucher, organizationEndUserId: member }), {
      memberId: member,
      voucherId: voucher,
      campaignId: null,
      transactionId: null,
    });
  });

  it('names nothing for a test event or an unexpected payload', () => {
    const none = { memberId: null, voucherId: null, campaignId: null, transactionId: null };
    assert.deepEqual(relatedTo({ type: 'webhook.test', data: { message: 'hi' } }), none);
    assert.deepEqual(relatedTo(null), none);
    assert.deepEqual(relatedTo('text'), none);
    assert.deepEqual(relatedTo({ data: { organizationEndUserId: 42 } }), none);
  });
});

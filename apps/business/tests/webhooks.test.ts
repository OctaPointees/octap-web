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

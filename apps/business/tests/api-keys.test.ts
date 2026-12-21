import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { blockedHint, defaultKeyChoice, readApiKey } from '../src/app/api-keys/domain/keys.ts';

describe('defaultKeyChoice', () => {
  it('gives the Owner a live key that can earn', () => {
    assert.deepEqual(defaultKeyChoice(true, false), { environment: 'LIVE', scope: 'write' });
    assert.deepEqual(defaultKeyChoice(true, true), { environment: 'LIVE', scope: 'write' });
  });

  it('gives a Developer a sandbox write key when the plan has sandbox', () => {
    assert.deepEqual(defaultKeyChoice(false, true), { environment: 'SANDBOX', scope: 'write' });
  });

  it('falls back to a live read key, since only the Owner makes live write keys', () => {
    assert.deepEqual(defaultKeyChoice(false, false), { environment: 'LIVE', scope: 'read' });
  });
});

describe('a key OctaP blocked', () => {
  const key = {
    id: 'k-1',
    name: 'Production',
    keyPrefix: 'octap_live_ab',
    scopes: ['read', 'write'],
    status: 'ACTIVE',
    environment: 'LIVE' as const,
    createdAt: '2026-12-01T00:00:00.000Z',
    lastUsedAt: null,
  };

  it('tells the business to replace an exposed key, and to contact support otherwise', () => {
    assert.equal(
      blockedHint({ at: '2026-12-21T00:00:00.000Z', reasonCode: 'KEY_EXPOSED' }),
      'Key exposed: create a new key and revoke this one',
    );
    assert.equal(
      blockedHint({ at: '2026-12-21T00:00:00.000Z', reasonCode: null }),
      'Contact OctaP support',
    );
  });

  it('reads a key from an older Core, with no block field, as not blocked', () => {
    assert.equal(readApiKey({ ...key, blocked: undefined as never }).blocked, null);
    const blocked = { at: '2026-12-21T00:00:00.000Z', reasonCode: 'OTHER' as const };
    assert.deepEqual(readApiKey({ ...key, blocked }).blocked, blocked);
  });
});

import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { defaultKeyChoice, keyCallsSearch } from '../src/app/api-keys/domain/keys.ts';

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

describe('keyCallsSearch', () => {
  it('filters the request log by the key', () => {
    assert.equal(keyCallsSearch('cred_123'), '?credentialId=cred_123');
  });

  it('encodes the id', () => {
    assert.equal(keyCallsSearch('a b&c'), '?credentialId=a+b%26c');
  });
});

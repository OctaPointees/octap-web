import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import type { ConsoleCredential } from '@octap/services';
import { defaultDiscountVnd, hasSandboxWriteKey } from '../src/app/sandbox/domain.ts';
import { wholeNumber } from '../src/app/settings/domain/program.ts';

const key = (patch: Partial<ConsoleCredential>) =>
  ({
    id: 'k1',
    name: 'test',
    keyPrefix: 'octap_test_12345678',
    scopes: ['read', 'write'],
    status: 'ACTIVE',
    environment: 'SANDBOX',
    createdAt: '2026-12-14T00:00:00.000Z',
    lastUsedAt: null,
    ...patch,
  }) as ConsoleCredential;

describe('hasSandboxWriteKey: the key Core records a console sandbox write under', () => {
  it('needs an active sandbox key that can write', () => {
    assert.equal(hasSandboxWriteKey([key({})]), true);
    assert.equal(hasSandboxWriteKey([]), false);
    assert.equal(hasSandboxWriteKey([key({ scopes: ['read'] })]), false);
    assert.equal(hasSandboxWriteKey([key({ status: 'REVOKED' })]), false);
    assert.equal(hasSandboxWriteKey([key({ environment: 'LIVE' })]), false);
    assert.equal(hasSandboxWriteKey([key({ environment: 'LIVE' }), key({ id: 'k2' })]), true);
  });
});

describe('defaultDiscountVnd: what a store takes off for the points', () => {
  it('is the points at the program point value, 1 ₫ a point when unset', () => {
    assert.equal(defaultDiscountVnd(500, 40), 20_000);
    assert.equal(defaultDiscountVnd(500, null), 500);
    assert.equal(defaultDiscountVnd(500, 0), 500);
  });
  it('is nothing without points', () => {
    assert.equal(defaultDiscountVnd(null, 40), null);
    assert.equal(defaultDiscountVnd(0, 40), null);
  });
});

describe('the amounts typed in the sandbox section', () => {
  it('read thousands grouped by dots or commas, and never turn a typo into another number', () => {
    assert.equal(wholeNumber('200.000'), 200_000);
    assert.equal(wholeNumber('200,000'), 200_000);
    assert.equal(wholeNumber('1.5'), null);
    assert.equal(wholeNumber('1e3'), null);
    assert.equal(wholeNumber('0x10'), null);
    assert.equal(wholeNumber('0'), null);
  });
});

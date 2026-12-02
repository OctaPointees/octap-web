import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  INVALID_SLUG_MESSAGE,
  normalizeSlug,
  requestedSlugOf,
  slugBlocksContinue,
  slugFromName,
  slugHint,
  slugLooksValid,
  slugSuggestions,
  type SlugCheck,
} from '../src/app/organization/slug.ts';

const check = (patch: Partial<SlugCheck>): SlugCheck => ({
  slug: 'my-shop',
  available: true,
  reason: null,
  suggestions: [],
  ...patch,
});

describe('slugFromName', () => {
  it('makes a slug from a Vietnamese business name, as Core does', () => {
    assert.equal(slugFromName('Cà Phê Sữa Đá'), 'ca-phe-sua-da');
    assert.equal(slugFromName('  Bánh Mì & Co. '), 'banh-mi-co');
    assert.equal(slugFromName('A!'), '');
    assert.equal(slugFromName('x'.repeat(60)).length, 48);
  });
});

describe('slug shape', () => {
  it('normalizes and checks the shape', () => {
    assert.equal(normalizeSlug(' My-Shop '), 'my-shop');
    assert.ok(slugLooksValid('my-shop'));
    for (const bad of ['ab', 'a--b', '-ab', 'ab-', 'my_shop', 'x'.repeat(49)])
      assert.ok(!slugLooksValid(bad), bad);
  });
});

describe('slugHint', () => {
  it('says nothing for an empty field, and refuses a bad shape without asking Core', () => {
    assert.deepEqual(slugHint('', undefined), { tone: 'idle' });
    assert.deepEqual(slugHint('a--b', undefined), { tone: 'error', message: INVALID_SLUG_MESSAGE });
  });

  it('waits for the answer about this slug, not an older one', () => {
    assert.deepEqual(slugHint('my-shop', undefined), { tone: 'checking' });
    assert.deepEqual(slugHint('my-shop-2', check({})), { tone: 'checking' });
  });

  it("shows Core's answer", () => {
    assert.deepEqual(slugHint('my-shop', check({})), { tone: 'ok', slug: 'my-shop' });
    const taken = slugHint('my-shop', check({ available: false, reason: 'TAKEN' }));
    assert.equal(taken.tone, 'error');
    assert.ok(slugBlocksContinue(taken));
    const reserved = slugHint('my-shop', check({ available: false, reason: 'RESERVED' }));
    assert.match((reserved as { message: string }).message, /reserved/);
  });

  it('lets the person go on when the check fails', () => {
    const hint = slugHint('my-shop', undefined, { failed: true, rateLimited: true });
    assert.equal(hint.tone, 'unknown');
    assert.match((hint as { message: string }).message, /Too many checks/);
    assert.ok(!slugBlocksContinue(hint));
  });
});

describe('renaming from Settings', () => {
  it('refuses the slug the organization already has, without asking Core', () => {
    assert.deepEqual(slugHint('my-shop', undefined, { current: 'my-shop' }), {
      tone: 'error',
      message: 'This is already the slug',
    });
  });

  it('reads the slug a pending UPDATE_SLUG request asks for', () => {
    const request = (patch: object) => ({
      requestType: 'UPDATE_SLUG',
      status: 'PENDING',
      payload: { slug: 'new-shop', previousSlug: 'my-shop' },
      ...patch,
    });
    assert.equal(requestedSlugOf(request({})), 'new-shop');
    assert.equal(requestedSlugOf(request({ status: 'APPROVED' })), null);
    assert.equal(requestedSlugOf(request({ requestType: 'UPDATE_PROFILE' })), null);
    assert.equal(requestedSlugOf(request({ payload: null })), null);
  });
});

describe('slugSuggestions', () => {
  it('offers up to three, without the one already typed', () => {
    const c = check({ suggestions: ['my-shop', 'my-shop-hn', 'my-shop-vn', 'my-shop-2'] });
    assert.deepEqual(slugSuggestions('my-shop', c), ['my-shop-hn', 'my-shop-vn', 'my-shop-2']);
    assert.deepEqual(slugSuggestions('', undefined), []);
  });
});

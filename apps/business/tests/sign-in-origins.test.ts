import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  applyChanges,
  MAX_SIGN_IN_ORIGINS,
  NO_CHANGES,
  originsToSave,
  originToAdd,
  parseOrigin,
  withAdded,
  withRemoved,
} from '../src/app/settings/domain/signInOrigins.ts';

const full = Array.from({ length: MAX_SIGN_IN_ORIGINS }, (_, i) => `https://s${i}.example`);

describe('a typed sign-in origin (OCT-398)', () => {
  for (const [typed, origin] of [
    ['https://shop.example', 'https://shop.example'],
    [' https://shop.example/ ', 'https://shop.example'],
    ['https://SHOP.example', 'https://shop.example'],
    ['https://shop.example:443', 'https://shop.example'],
    ['https://shop.example:8443', 'https://shop.example:8443'],
    ['http://localhost:3000', 'http://localhost:3000'],
    ['http://127.0.0.1:5173', 'http://127.0.0.1:5173'],
    ['http://[::1]:3000', 'http://[::1]:3000'],
  ])
    it(`accepts ${typed}`, () => assert.equal(parseOrigin(typed).origin, origin));

  for (const typed of [
    '',
    'shop.example',
    'localhost:3000',
    'http://shop.example',
    'http://localhost.shop.example',
    'https://',
    'https://shop.example/path',
    'https://shop.example?x=1',
    'https://shop.example#top',
    'https://user@shop.example',
    'https://*.shop.example',
    'javascript:alert(1)',
    `https://${'a.'.repeat(130)}example`,
  ])
    it(`refuses "${typed.slice(0, 40)}"`, () => {
      const { origin, error } = parseOrigin(typed);
      assert.equal(origin, null);
      assert.ok(error);
    });

  it('refuses a duplicate, however it is written', () => {
    const { error } = originToAdd('https://SHOP.example/', ['https://shop.example']);
    assert.match(error ?? '', /already on the list/);
  });

  it('refuses one more than Core allows', () => {
    assert.match(originToAdd('https://new.example', full).error ?? '', /at most 20/);
  });
});

describe('changes to the sign-in origins (OCT-398)', () => {
  it('adding one back, or removing one just added, is no change', () => {
    const a = 'https://a.example';
    assert.deepEqual(withAdded(withRemoved(NO_CHANGES, a), a), NO_CHANGES);
    assert.deepEqual(withRemoved(withAdded(NO_CHANGES, a), a), NO_CHANGES);
  });

  it('keeps what a teammate saved meanwhile', () => {
    const changes = withRemoved(withAdded(NO_CHANGES, 'https://new.example'), 'https://a.example');
    const latest = ['https://a.example', 'https://teammate.example'];
    assert.deepEqual(originsToSave(latest, changes), [
      'https://teammate.example',
      'https://new.example',
    ]);
  });

  it('does not repeat one a teammate added too', () => {
    const changes = withAdded(NO_CHANGES, 'https://a.example');
    assert.deepEqual(applyChanges(['https://a.example'], changes), ['https://a.example']);
  });

  it('refuses to save when there is no room left', () => {
    assert.throws(
      () => originsToSave(full, withAdded(NO_CHANGES, 'https://new.example')),
      /at most 20/,
    );
  });
});

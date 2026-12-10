import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { returnPathOf } from '../src/app/auth/returnTo.ts';

describe('the page to return to after signing in', () => {
  it("returns to an organization's page with its query, such as a member a link opens", () => {
    const from =
      '/organizations/04c2d709-a670-4f85-b33b-f9898d1ddfa1/members?open=5ffeb32f-491c-4b6b-9b8a-13d746b7913b';
    assert.equal(returnPathOf({ from }), from);
    assert.equal(
      returnPathOf({ from: '/organizations/thread-co-store/vouchers?open=v1#top' }),
      '/organizations/thread-co-store/vouchers?open=v1#top',
    );
    assert.equal(
      returnPathOf({ invitation: 'x', from: '/organizations/acme/campaigns/c1' }),
      '/organizations/acme/campaigns/c1',
    );
  });

  it('ignores anything else: no state, the chooser, other pages, outside or odd paths', () => {
    for (const state of [null, undefined, {}, { from: 42 }])
      assert.equal(returnPathOf(state), null);
    for (const from of [
      '/organizations',
      '/organizations/',
      '/organizations/acme',
      '/onboarding',
      'https://evil.example/organizations/acme/members',
      '//evil.example/organizations/acme/members',
      '/organizations/acme//evil.example',
      '/organizations/acme/\\evil',
    ])
      assert.equal(returnPathOf({ from }), null, from);
  });
});

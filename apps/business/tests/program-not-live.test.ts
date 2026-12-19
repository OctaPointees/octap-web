import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { lockedReason, notLiveBanner } from '../src/app/dashboard/domain/setup.ts';

describe('the shared "Your program isn\'t live yet" banner (O-8)', () => {
  it('stays away when live, and on the pages that already say it', () => {
    assert.equal(notLiveBanner('live', 'members', true), null);
    assert.equal(notLiveBanner('none', 'dashboard', true), null);
    assert.equal(notLiveBanner('none', 'settings', true), null);
  });

  it('says why, and sends an Owner with no rules to set them', () => {
    assert.deepEqual(notLiveBanner('none', 'members', true), {
      title: "Your program isn't live yet",
      detail: "Set your points rules: members can't earn points until they're live.",
      action: 'rules',
    });
    assert.deepEqual(notLiveBanner('none', 'vouchers', false), {
      title: "Your program isn't live yet",
      detail:
        "Your Owner needs to set the points rules: members can't earn points until they're live.",
      action: 'setup',
    });
    assert.equal(
      notLiveBanner('review', 'campaigns', true)?.detail,
      "OctaP is reviewing your points rules: members can't earn points until they're live.",
    );
    for (const stage of ['applying', 'checking'] as const)
      assert.equal(notLiveBanner(stage, 'members', true)?.action, 'setup');
  });
});

describe('pages stay closed until the points rules are live', () => {
  const OPEN = ['dashboard', 'settings', 'program', 'billing', 'notifications', 'team'];
  const CLOSED = [
    'members',
    'membership',
    'api-keys',
    'webhooks',
    'request-log',
    'sign-in',
    'chat',
    'insights',
    'transactions',
    'vouchers',
    'campaigns',
    'mcp-apps',
    'audit',
    'exports',
  ];

  it('opens every page once live, for an Owner and a Developer', () => {
    for (const page of [...OPEN, ...CLOSED]) {
      assert.equal(lockedReason('live', page, true), null);
      assert.equal(lockedReason('live', page, false), null);
    }
  });

  it('keeps the checklist, Settings, the plan, the inbox, Team and the sandbox pages open before then', () => {
    for (const stage of ['none', 'review', 'applying', 'checking'] as const)
      for (const page of OPEN) {
        assert.equal(lockedReason(stage, page, true), null);
        assert.equal(lockedReason(stage, page, false), null);
      }
  });

  it('closes every other page, for a Developer too, and says what is left', () => {
    for (const page of CLOSED) {
      assert.ok(lockedReason('none', page, true));
      assert.ok(lockedReason('none', page, false));
    }
    assert.equal(
      lockedReason('none', 'vouchers', true),
      'Opens once your program is live. Set your points rules.',
    );
    assert.equal(
      lockedReason('none', 'transactions', false),
      'Opens once your program is live. Your Owner needs to set the points rules.',
    );
    assert.equal(
      lockedReason('review', 'insights', true),
      'Opens once your program is live. OctaP is reviewing your points rules.',
    );
  });
});

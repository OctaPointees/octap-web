import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { lockedReason, notLiveBanner, trialStep } from '../src/app/dashboard/domain/setup.ts';

describe('trial in the setup checklist (O-6)', () => {
  it('shows only for a trial license', () => {
    assert.equal(trialStep(null, true), null);
    assert.equal(trialStep({ tier: 'STARTER', daysLeft: 20 }, true), null);
  });

  it('counts the days left, and asks an Owner to choose a plan', () => {
    assert.deepEqual(trialStep({ tier: 'TRIAL', daysLeft: 12 }, true), {
      title: 'Free trial: 12 days left',
      detail: 'Choose a plan to keep your program running after the trial.',
    });
    assert.equal(trialStep({ tier: 'TRIAL', daysLeft: 1 }, true)?.title, 'Free trial: 1 day left');
    assert.equal(
      trialStep({ tier: 'TRIAL', daysLeft: 12 }, false)?.detail,
      'Ask your Owner to choose a plan before the trial ends.',
    );
  });

  it('says when the trial has ended', () => {
    assert.equal(trialStep({ tier: 'TRIAL', daysLeft: 0 }, true)?.title, 'Free trial ended');
    assert.equal(trialStep({ tier: 'TRIAL', daysLeft: -3 }, true)?.title, 'Free trial ended');
  });
});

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
  const OPEN = [
    'dashboard',
    'settings',
    'billing',
    'notifications',
    'membership',
    'api-keys',
    'webhooks',
    'request-log',
    'members',
    'team',
  ];
  const CLOSED = [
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

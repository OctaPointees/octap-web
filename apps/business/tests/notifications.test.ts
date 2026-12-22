import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  badgeCount,
  bellLabel,
  categoriesFor,
  agoLabel,
  categoryCounts,
  severityCounts,
  categoryOf,
  dayGroupOf,
  detailOf,
  groupByDay,
  liveEffectOf,
  OPEN_ITEM_ACTIONS,
  openItemTitle,
  shortAgo,
  titleOf,
  toastKeyOf,
  visibleNotifications,
  type Notification,
} from '../../../packages/shared/src/notifications/model.ts';

const notification = (
  type: string,
  data: Record<string, unknown> = {},
  extra: Partial<Notification> = {},
) =>
  ({
    id: 'n1',
    sequence: 1,
    type,
    severity: 'INFO',
    organizationId: 'org',
    count: 1,
    firstAt: '2026-12-01T10:00:00Z',
    lastAt: '2026-12-01T10:00:00Z',
    data,
    unread: true,
    ...extra,
  }) as Notification;

describe('detailOf', () => {
  it('says why, or what it means, under the title', () => {
    const cases: [string, Record<string, unknown>, string | null][] = [
      ['voucher.returned', { outcome: 'REJECTED', reason: 'Too generous' }, 'Too generous'],
      [
        'license.expiry_notice',
        {
          stage: 'DAYS_7',
          endsAt: '2027-01-10T00:00:00Z',
          featuresLost: ['membership.levels'],
          nextPlanName: 'Starter',
        },
        "Starter starts on 10 Jan 2027. What you've set up keeps working, but new uses of these features are refused.",
      ],
      ['voucher.returned', { outcome: 'WITHDRAWN' }, 'It is back to draft.'],
      ['program.provision.failed', { reason: 'chain busy' }, 'chain busy'],
      ['program.provision.failed', {}, null],
      ['budget.low', { remaining: 2000, capacity: 10000 }, '2.000 of 10.000 points left.'],
      [
        'license.payment_needs_attention',
        { reason: 'UNDERPAID', expectedVnd: 500000, receivedVnd: 200000 },
        'Received 200.000 ₫ of 500.000 ₫.',
      ],
      [
        'organization.change_request.decided',
        { outcome: 'REJECTED', reason: 'No payment' },
        'No payment',
      ],
      ['organization.change_request.decided', { outcome: 'APPROVED' }, null],
      ['platform.announcement', { body: 'First line\nSecond' }, 'First line'],
      ['budget.topped_up', { amount: 5 }, null],
    ];
    for (const [type, data, expected] of cases)
      assert.equal(detailOf(notification(type, data)), expected, type);
  });
});

describe('categoryCounts', () => {
  it('counts the notifications this build can show, by category', () => {
    assert.deepEqual(
      categoryCounts([
        notification('voucher.activated', { title: 'A' }),
        notification('voucher.expired', { title: 'B' }),
        notification('license.renewed', { planName: 'Growth' }),
        notification('unknown.type', {}),
      ]),
      { vouchers: 2, billing: 1 },
    );
  });
});

describe('severityCounts', () => {
  it('counts the notifications this build can show, by severity and in all', () => {
    assert.deepEqual(
      severityCounts([
        notification('voucher.activated', { title: 'A' }),
        notification('budget.low', { threshold: 80 }, { severity: 'WARNING' }),
        notification('unknown.type', {}, { severity: 'WARNING' }),
      ]),
      { total: 2, ACTION: 0, WARNING: 1, INFO: 1 },
    );
  });
});

describe('agoLabel', () => {
  it('adds "ago" to a relative time, and leaves "just now" and dates alone', () => {
    const now = Date.parse('2026-12-04T12:00:00Z');
    assert.equal(agoLabel('2026-12-03T12:00:00Z', now), '1d ago');
    assert.equal(agoLabel('2026-12-04T11:59:40Z', now), 'just now');
    assert.equal(agoLabel('2026-11-01T12:00:00Z', now), '1 Nov');
  });
});

describe('titleOf', () => {
  it('puts each notifying type into words from its payload', () => {
    const cases: [string, Record<string, unknown>, string][] = [
      ['voucher.submitted', { title: 'Summer10' }, '"Summer10" is waiting for your approval'],
      [
        'voucher.returned',
        { title: 'Summer10', outcome: 'REJECTED', reason: 'Too generous' },
        '"Summer10" was returned',
      ],
      ['voucher.returned', { title: 'S', outcome: 'WITHDRAWN' }, '"S" was withdrawn from approval'],
      ['voucher.publish.failed', { title: 'Summer10' }, '"Summer10" couldn\'t be published'],
      ['voucher.activated', { title: 'Spring5' }, '"Spring5" is live'],
      ['voucher.expired', { title: 'Spring5' }, '"Spring5" has expired'],
      ['credits.earn.failed', { failureCode: 'BUDGET_EXHAUSTED' }, 'Earn failed: budget exhausted'],
      ['credits.earn.failed', { failureCode: 'REJECTED' }, 'Earn failed: rejected'],
      [
        'activity.unrecognised',
        { kind: 'SPEND', pointsAmount: -1200 },
        '1.200 points were spent outside OctaP',
      ],
      [
        'activity.unrecognised',
        { kind: 'CLAIM', pointsAmount: 300 },
        'A voucher was claimed outside OctaP',
      ],
      [
        'activity.unrecognised',
        { kind: 'USE', pointsAmount: 0 },
        'A voucher was used outside OctaP',
      ],
      ['budget.low', { threshold: 80 }, 'Points budget 80% used'],
      ['license.usage_threshold', { threshold: 100 }, "100% of this month's transactions used"],
      [
        'license.expiry_notice',
        { planName: 'Growth', stage: 'DAYS_7', daysLeft: 7 },
        'Growth ends in 7 days',
      ],
      [
        'license.expiry_notice',
        { planName: 'Growth', stage: 'DAYS_1', daysLeft: 1 },
        'Growth ends in 1 day',
      ],
      [
        'license.expiry_notice',
        { planName: 'Growth', stage: 'GRACE' },
        'Growth is in its grace period',
      ],
      ['license.expiry_notice', { planName: 'Growth', stage: 'EXPIRED' }, 'Growth has expired'],
      [
        'license.expiry_notice',
        {
          planName: 'Growth',
          stage: 'DAYS_7',
          daysLeft: 7,
          featuresLost: ['membership.levels'],
          nextPlanName: 'Starter',
        },
        "Growth ends in 7 days: Starter doesn't include Membership levels",
      ],
      [
        'license.expiry_notice',
        {
          planName: 'Growth',
          stage: 'DAYS_1',
          daysLeft: 1,
          featuresLost: ['webhooks', 'membership.levels', 'future.feature'],
          nextPlanName: 'Starter',
        },
        "Growth ends in 1 day: Starter doesn't include Webhooks, Membership levels and future.feature",
      ],
      [
        'license.expiry_notice',
        {
          planName: 'Growth',
          stage: 'DAYS_7',
          daysLeft: 7,
          featuresLost: [],
          nextPlanName: 'Growth',
        },
        'Growth ends in 7 days',
      ],
      [
        'license.payment_needs_attention',
        { paymentCode: 'OCT123', reason: 'UNDERPAID', expectedVnd: 500000, receivedVnd: 200000 },
        'Transfer for OCT123 is 300.000 ₫ short',
      ],
      [
        'license.payment_needs_attention',
        { paymentCode: 'OCT123', reason: 'ORDER_EXPIRED' },
        "Transfer for OCT123 needs OctaP's review",
      ],
      ['license.renewed', { planName: 'Growth' }, 'Growth license renewed'],
      ['program.provisioned', {}, 'Your loyalty program is live'],
      ['program.provision.failed', { reason: 'chain busy' }, 'Program set-up failed'],
      ['budget.topped_up', { amount: 50000 }, 'Budget topped up by 50.000 points'],
      ['program.earn_rate.changed', { earnBps: 250 }, 'Earn rate is now 2.5%'],
      [
        'organization.change_request.decided',
        { requestType: 'UPDATE_EARN_RATE', outcome: 'APPROVED' },
        'Earn rate change request approved',
      ],
      [
        'organization.change_request.decided',
        { requestType: 'BUDGET_TOP_UP', outcome: 'REJECTED', reason: 'No payment' },
        'Budget top-up request rejected',
      ],
    ];
    for (const [type, data, expected] of cases)
      assert.equal(titleOf(notification(type, data)), expected, type);
  });

  it('skips a type a newer Core sends that this build does not know', () => {
    assert.equal(titleOf(notification('voucher.teleported')), null);
    assert.equal(categoryOf('voucher.teleported'), 'vouchers');
    assert.equal(categoryOf('activity.unrecognised'), 'credits');
    assert.match(
      detailOf(notification('activity.unrecognised', { kind: 'USE' })) ?? '',
      /new copy of the voucher/,
    );
    assert.match(
      detailOf(notification('activity.unrecognised', { kind: 'SPEND' })) ?? '',
      /returning the points/,
    );
    assert.deepEqual(visibleNotifications([notification('something.new')]), []);
  });
});

describe('filters', () => {
  const items = [
    notification('voucher.activated', { title: 'A' }),
    notification('budget.low', { threshold: 80 }, { severity: 'WARNING' }),
    notification('credits.earn.failed', { failureCode: 'REJECTED' }, { severity: 'WARNING' }),
  ];

  it('narrows by severity and by category', () => {
    assert.deepEqual(
      visibleNotifications(items, { severities: ['WARNING'], categories: [] }).map((n) => n.type),
      ['budget.low', 'credits.earn.failed'],
    );
    assert.deepEqual(
      visibleNotifications(items, { severities: ['WARNING'], categories: ['credits'] }).map(
        (n) => n.type,
      ),
      ['credits.earn.failed'],
    );
  });

  it('offers a Business Developer no billing, program or request categories, but webhooks and announcements', () => {
    assert.deepEqual(
      categoriesFor('developer').map((c) => c.value),
      ['vouchers', 'credits', 'webhooks', 'announcements'],
    );
    assert.equal(categoriesFor('owner').length, 7);
    assert.equal(categoriesFor('platform').length, 6);
    assert.ok(!categoriesFor('platform').some((c) => c.value === 'webhooks'));
  });
});

describe('a webhook endpoint turned off for failing', () => {
  const data = {
    endpointId: 'e1',
    origin: 'https://api.example.com',
    failingSince: '2026-12-01T08:00:00.000Z',
    lastError: 'HTTP 503',
  };

  it('says which endpoint, under Webhooks, for the Owner and Business Developers', () => {
    const item = notification('webhook.endpoint.auto_disabled', data, { severity: 'ACTION' });
    assert.equal(categoryOf(item.type), 'webhooks');
    assert.equal(titleOf(item), 'Webhook endpoint https://api.example.com turned off');
    assert.deepEqual(
      visibleNotifications([item]).map((n) => n.type),
      ['webhook.endpoint.auto_disabled'],
    );
    assert.deepEqual(liveEffectOf(item.type), { notifies: true, resolves: [] });
  });

  it('says what to do, with the last error when Core has one', () => {
    const withError = detailOf(notification('webhook.endpoint.auto_disabled', data));
    assert.match(withError!, /^No delivery has succeeded since 1 Dec 2026\./);
    assert.match(
      withError!,
      /turn the endpoint back on, then resend what failed\. Last error: HTTP 503$/,
    );
    const without = detailOf(
      notification('webhook.endpoint.auto_disabled', { ...data, lastError: null }),
    );
    assert.ok(without!.endsWith('resend what failed.'));
  });
});

describe('day groups and times', () => {
  const now = new Date(2026, 11, 3, 9, 0); // Thursday 3 December, 09:00 local

  it('puts a moment under Today, Yesterday, This week or Older, across midnight', () => {
    assert.equal(dayGroupOf(new Date(2026, 11, 3, 0, 0).toISOString(), now), 'Today');
    assert.equal(dayGroupOf(new Date(2026, 11, 2, 23, 59).toISOString(), now), 'Yesterday');
    assert.equal(dayGroupOf(new Date(2026, 10, 27, 12, 0).toISOString(), now), 'This week');
    assert.equal(dayGroupOf(new Date(2026, 10, 26, 12, 0).toISOString(), now), 'Older');
  });

  it('keeps a newest-first list in order under its headings', () => {
    const at = (d: number, h: number) => ({ lastAt: new Date(2026, 11, d, h).toISOString() });
    const groups = groupByDay([at(3, 8), at(3, 1), at(2, 20), at(1, 9), at(1, 8)], now);
    assert.deepEqual(
      groups.map((g) => [g.label, g.items.length]),
      [
        ['Today', 2],
        ['Yesterday', 1],
        ['This week', 2],
      ],
    );
  });

  it('says how long ago in a few characters', () => {
    const t = now.getTime();
    assert.equal(shortAgo(new Date(t - 30_000).toISOString(), t), 'just now');
    assert.equal(shortAgo(new Date(t - 2 * 60_000).toISOString(), t), '2m');
    assert.equal(shortAgo(new Date(t - 3 * 3_600_000).toISOString(), t), '3h');
    assert.equal(shortAgo(new Date(t - 2 * 86_400_000).toISOString(), t), '2d');
  });
});

describe('the bell', () => {
  it('shows "99+" past 99', () => {
    assert.equal(badgeCount(3), '3');
    assert.equal(badgeCount(99), '99');
    assert.equal(badgeCount(100), '99+');
  });

  it('names unread and open items for a screen reader', () => {
    assert.equal(bellLabel(0, 0), 'Notifications');
    assert.equal(bellLabel(4, 2), 'Notifications, 4 unread, 2 need action');
    assert.equal(bellLabel(100, 0), 'Notifications, 99+ unread');
  });
});

describe('live events', () => {
  it('follows NOTIFICATION_RULES: what notifies and what it resolves', () => {
    assert.deepEqual(liveEffectOf('voucher.activated'), {
      notifies: true,
      resolves: ['voucherApproval', 'voucherPublishFailed'],
    });
    assert.deepEqual(liveEffectOf('voucher.archived'), {
      notifies: false,
      resolves: ['voucherPublishFailed'],
    });
    assert.equal(liveEffectOf('credits.earned'), null);
    assert.equal(liveEffectOf('something.new'), null);
  });

  it('toasts a grouped type once per 15-minute bucket, and others every time', () => {
    const a = toastKeyOf('credits.earn.failed', '2026-12-01T10:01:00Z');
    assert.equal(a, toastKeyOf('credits.earn.failed', '2026-12-01T10:14:59Z'));
    assert.notEqual(a, toastKeyOf('credits.earn.failed', '2026-12-01T10:15:00Z'));
    assert.equal(toastKeyOf('voucher.activated', '2026-12-01T10:01:00Z'), null);
  });
});

describe('openItemTitle', () => {
  it('says what each open item is waiting for', () => {
    const base = { id: 'x', organizationId: 'org', createdAt: '2026-12-01T10:00:00Z' };
    assert.equal(
      openItemTitle({
        ...base,
        kind: 'paymentUnderpaid',
        paymentCode: 'OCT9',
        expectedVnd: 1_000_000,
        receivedVnd: 400_000,
        orderExpiresAt: '2026-12-08T10:00:00Z',
      }),
      'Transfer for OCT9 is 600.000 ₫ short',
    );
    assert.equal(
      openItemTitle({ ...base, kind: 'changeRequest', requestType: 'PROVISION_PROGRAM' }),
      'Program set-up request is waiting for review',
    );
    assert.equal(
      openItemTitle({
        ...base,
        organizationId: null,
        kind: 'paymentTransfer',
        status: 'UNMATCHED',
        reason: 'NO_CODE',
        amountVnd: 250_000,
        owedRefundVnd: 0,
      }),
      'Transfer of 250.000 ₫ matches no order: NO_CODE',
    );
  });

  it("names a Business Developer's draft campaign waiting for the Owner, and the button to review it", () => {
    assert.equal(
      openItemTitle({
        id: 'c1',
        organizationId: 'org',
        createdAt: '2026-12-01T10:00:00Z',
        kind: 'campaignApproval',
        campaignName: 'Tết double points',
        startsAt: '2026-12-20T00:00:00Z',
        endsAt: '2027-01-05T00:00:00Z',
      }),
      '"Tết double points" is waiting for you to activate it',
    );
    assert.equal(OPEN_ITEM_ACTIONS.campaignApproval, 'Review campaign');
  });
});

describe('a member dispute waiting in the bell', () => {
  it('names the member, says what to do, and links to the inbox', () => {
    const item = {
      kind: 'memberDispute' as const,
      id: 'd-1',
      organizationId: 'o-1',
      createdAt: '2026-12-22T01:00:00.000Z',
      disputeKind: 'NOT_CREDITED',
      memberName: 'An',
    };
    assert.equal(openItemTitle(item), 'An reported a problem');
    assert.equal(openItemTitle({ ...item, memberName: null }), 'A member reported a problem');
    assert.equal(OPEN_ITEM_ACTIONS.memberDispute, 'Answer it');
  });
});

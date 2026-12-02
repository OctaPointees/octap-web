import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  announcementOf,
  announcementProblems,
  announcementRequest,
  categoriesFor,
  categoryOf,
  liveEffectOf,
  titleOf,
  toastKeyOf,
  visibleNotifications,
  type AnnouncementDraft,
  type Notification,
} from '../../../packages/shared/src/notifications/model.ts';

const announcement = (data: Record<string, unknown>) =>
  ({
    id: 'n1',
    sequence: 1,
    type: 'platform.announcement',
    severity: 'WARNING',
    organizationId: 'org',
    count: 1,
    firstAt: '2026-12-02T10:00:00Z',
    lastAt: '2026-12-02T10:00:00Z',
    data,
    unread: true,
  }) as unknown as Notification;

const draft = (patch: Partial<AnnouncementDraft> = {}): AnnouncementDraft => ({
  title: 'Maintenance tonight',
  body: '',
  link: '',
  severity: 'INFO',
  target: ['org-1'],
  ...patch,
});

describe('announcements in the console (OCT-397)', () => {
  it('shows the title, under Announcements, for Business Developers too', () => {
    const n = announcement({ title: 'Maintenance tonight at 22:00' });
    assert.equal(titleOf(n), 'Maintenance tonight at 22:00');
    assert.equal(categoryOf('platform.announcement'), 'announcements');
    assert.deepEqual(visibleNotifications([n], { severities: [], categories: ['announcements'] }), [
      n,
    ]);
    assert.ok(categoriesFor('developer').some((c) => c.value === 'announcements'));
  });

  it('notifies live and toasts every time, before the contracts carry its rule', () => {
    assert.deepEqual(liveEffectOf('platform.announcement'), { notifies: true, resolves: [] });
    assert.equal(toastKeyOf('platform.announcement', '2026-12-02T10:00:00Z'), null);
  });

  it('opens the body and only an https link', () => {
    assert.deepEqual(
      announcementOf(
        announcement({ title: 'T', body: 'Details', link: 'https://status.octap.biz' }),
      ),
      {
        title: 'T',
        body: 'Details',
        link: 'https://status.octap.biz',
      },
    );
    assert.equal(
      announcementOf(announcement({ title: 'T', link: 'javascript:alert(1)' }))?.link,
      null,
    );
    assert.equal(announcementOf(announcement({ title: 'T', body: null }))?.body, null);
    assert.equal(
      announcementOf({ type: 'voucher.activated', data: {} } as unknown as Notification),
      null,
    );
  });
});

describe('the admin form (OCT-397)', () => {
  it("needs a title, Core's lengths, an https link and a target", () => {
    assert.deepEqual(announcementProblems(draft()), {});
    assert.ok(announcementProblems(draft({ title: '   ' })).title);
    assert.ok(announcementProblems(draft({ title: 'x'.repeat(121) })).title);
    assert.ok(announcementProblems(draft({ body: 'x'.repeat(1001) })).body);
    assert.ok(announcementProblems(draft({ link: 'http://example.com' })).link);
    assert.ok(announcementProblems(draft({ link: 'not a url' })).link);
    assert.ok(announcementProblems(draft({ target: [] })).target);
    assert.deepEqual(announcementProblems(draft({ target: 'ALL' })), {});
  });

  it('sends trimmed text, nulls for empty fields, and one kind of target', () => {
    assert.deepEqual(announcementRequest(draft({ title: ' Hi ', body: ' ', link: '' })), {
      title: 'Hi',
      body: null,
      link: null,
      severity: 'INFO',
      organizationIds: ['org-1'],
    });
    assert.deepEqual(announcementRequest(draft({ target: 'ALL', severity: 'WARNING' })), {
      title: 'Maintenance tonight',
      body: null,
      link: null,
      severity: 'WARNING',
      allOrganizations: true,
    });
  });
});

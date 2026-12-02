import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  accessLabel,
  liveConnections,
  nextExpiry,
  roleLabel,
  signOutAllSummary,
  signOutTitle,
  type McpConnection,
} from '../src/app/mcp-apps/domain/connections.ts';

const now = Date.parse('2026-12-02T10:00:00Z');
const connection = (id: string, signedInAt: string, expiresAt: string): McpConnection => ({
  id,
  clientName: 'Claude Code',
  organization: { id: 'org', name: 'Lotus Mart' },
  persona: 'BUSINESS_OWNER',
  canMakeChanges: true,
  signedInAt,
  expiresAt,
});

describe('liveConnections', () => {
  it('keeps only connections not yet expired, newest sign-in first', () => {
    const list = [
      connection('old', '2026-12-02T09:10:00Z', '2026-12-02T10:10:00Z'),
      connection('expired', '2026-12-02T08:00:00Z', '2026-12-02T09:00:00Z'),
      connection('new', '2026-12-02T09:50:00Z', '2026-12-02T10:50:00Z'),
      connection('exactly-now', '2026-12-02T09:00:00Z', '2026-12-02T10:00:00Z'),
    ];
    assert.deepEqual(
      liveConnections(list, now).map((c) => c.id),
      ['new', 'old'],
    );
  });
});

describe('nextExpiry', () => {
  it('is the soonest expiry still ahead, or null with none', () => {
    const list = [
      connection('a', '2026-12-02T09:50:00Z', '2026-12-02T10:50:00Z'),
      connection('b', '2026-12-02T09:10:00Z', '2026-12-02T10:10:00Z'),
      connection('gone', '2026-12-02T08:00:00Z', '2026-12-02T09:00:00Z'),
    ];
    assert.equal(nextExpiry(list, now), Date.parse('2026-12-02T10:10:00Z'));
    assert.equal(nextExpiry([list[2]], now), null);
    assert.equal(nextExpiry([], now), null);
  });
});

describe('labels', () => {
  it('names the role and what a connection may do', () => {
    assert.equal(roleLabel('BUSINESS_OWNER'), 'Owner');
    assert.equal(roleLabel('BUSINESS_DEVELOPER'), 'Business Developer');
    assert.equal(accessLabel({ canMakeChanges: true }), 'Can make changes');
    assert.equal(accessLabel({ canMakeChanges: false }), 'Read only');
  });

  it('names the host and organization when signing one out, even with a blank host name', () => {
    const c = connection('a', '2026-12-02T09:50:00Z', '2026-12-02T10:50:00Z');
    assert.equal(signOutTitle(c), 'Sign out Claude Code from Lotus Mart?');
    assert.equal(signOutTitle({ ...c, clientName: '  ' }), 'Sign out this app from Lotus Mart?');
  });

  it('counts what "Sign out all" ends', () => {
    assert.equal(signOutAllSummary(1), 'The connected app stops working on its next request');
    assert.equal(signOutAllSummary(3), 'All 3 connected apps stop working on their next request');
  });
});

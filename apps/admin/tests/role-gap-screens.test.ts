import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ADMIN_ACTIONS,
  adminActionLabel,
  adminChangeLines,
  entryOrganizationId,
} from '../src/app/features/dashboard/pages/observability/adminActions.ts';
import {
  memberFilters,
  memberStatusLabel,
  transactionStatusLabel,
  transactionStatusTone,
  transactionTypeLabel,
} from '../src/app/features/dashboard/pages/partners/members.ts';

describe('admin actions', () => {
  it('names each action Core records in the platform log', () => {
    assert.deepEqual(ADMIN_ACTIONS.map(adminActionLabel), [
      'License plan created',
      'License plan updated',
      'API key blocked',
      'API key unblocked',
    ]);
  });

  it('keeps an unknown action as its code', () => {
    assert.equal(adminActionLabel('license_plan.archived'), 'license_plan.archived');
  });

  it('finds the organization a key block is about', () => {
    assert.equal(entryOrganizationId({ organizationId: 'org-1', reasonCode: 'OTHER' }), 'org-1');
    assert.equal(entryOrganizationId({ name: 'Pro' }), null);
    assert.equal(entryOrganizationId(null), null);
  });

  it('reads a block reason in words, the organization left to its own column', () => {
    const lines = adminChangeLines('api_key.blocked', {
      organizationId: 'org-1',
      reasonCode: 'KEY_EXPOSED',
      note: 'Posted in a forum',
    });
    assert.deepEqual(lines, [
      ['Reason', 'Key exposed'],
      ['Note', 'Posted in a forum'],
    ]);
  });

  it('shows nothing for an entry without changes', () => {
    assert.deepEqual(adminChangeLines('license_plan.created', null), []);
  });
});

describe('an organization’s members', () => {
  it('sends Core only the filters that were set', () => {
    assert.deepEqual(memberFilters('  ', ''), {});
    assert.deepEqual(memberFilters(' an ', 'BLOCKED'), { q: 'an', status: 'BLOCKED' });
    assert.deepEqual(memberFilters('', 'SOMETHING'), {});
  });

  it('reads statuses and transaction types in words', () => {
    assert.equal(memberStatusLabel('BLOCKED'), 'Blocked');
    assert.equal(transactionTypeLabel('REDEEM'), 'Redeem');
    assert.equal(transactionStatusLabel('AWAITING_BUDGET'), 'Waiting for budget');
    assert.equal(transactionTypeLabel('NEW_KIND'), 'New kind');
  });

  it('colours a transaction by how it ended', () => {
    assert.equal(transactionStatusTone('CONFIRMED'), 'badge-success');
    assert.equal(transactionStatusTone('FAILED'), 'badge-error');
    assert.equal(transactionStatusTone('PENDING'), 'badge-warning');
  });
});

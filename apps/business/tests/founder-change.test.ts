import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  documentProblem,
  founderCandidates,
  founderChangeActions,
  type FounderChange,
} from '../src/app/team/domain/founderChange.ts';

const person = (id: string) => ({ id, email: `${id}@example.com`, fullName: id });
const change = (overrides: Partial<FounderChange> = {}): FounderChange => ({
  id: 'request',
  state: 'PENDING',
  requestedBy: person('owner'),
  previousFounder: person('founder'),
  newFounder: person('owner'),
  requestedByFounder: false,
  reason: 'The company was sold',
  objection: null,
  newFounderVerified: false,
  documents: [],
  reviewReason: null,
  createdAt: '2026-12-14T00:00:00.000Z',
  decidedAt: null,
  appliedAt: null,
  ...overrides,
});

describe('founderChangeActions', () => {
  it('lets an Owner ask when no change is going', () => {
    assert.equal(founderChangeActions(null, 'owner', 'founder').canAsk, true);
    assert.equal(
      founderChangeActions(change({ state: 'REJECTED' }), 'owner', 'founder').canAsk,
      true,
    );
    assert.equal(founderChangeActions(change(), 'owner', 'founder').canAsk, false);
  });

  it('lets the founder object only to a change another Owner asked for, before OctaP decides', () => {
    assert.equal(founderChangeActions(change(), 'founder', 'founder').canObject, true);
    assert.equal(founderChangeActions(change(), 'owner', 'founder').canObject, false);
    assert.equal(
      founderChangeActions(change({ requestedByFounder: true }), 'founder', 'founder').canObject,
      false,
    );
    assert.equal(
      founderChangeActions(change({ state: 'AWAITING_VERIFICATION' }), 'founder', 'founder')
        .canObject,
      false,
    );
  });

  it('lets the Owner who asked, or the founder, cancel a change that has not applied', () => {
    assert.equal(founderChangeActions(change(), 'owner', 'founder').canCancel, true);
    assert.equal(founderChangeActions(change(), 'founder', 'founder').canCancel, true);
    assert.equal(founderChangeActions(change(), 'third', 'founder').canCancel, false);
    assert.equal(
      founderChangeActions(change({ state: 'APPLIED' }), 'owner', 'founder').canCancel,
      false,
    );
  });

  it('sends only the new founder to verify, and only until eKYC verified them', () => {
    assert.equal(founderChangeActions(change(), 'owner', 'founder').mustVerify, true);
    assert.equal(founderChangeActions(change(), 'founder', 'founder').mustVerify, false);
    assert.equal(
      founderChangeActions(change({ newFounderVerified: true }), 'owner', 'founder').mustVerify,
      false,
    );
  });
});

describe('founderCandidates', () => {
  it('offers active Owners other than the founder', () => {
    const members = [
      { id: 'founder', persona: 'BUSINESS_OWNER', status: 'ACTIVE', founder: true },
      { id: 'owner', persona: 'BUSINESS_OWNER', status: 'ACTIVE', founder: false },
      { id: 'away', persona: 'BUSINESS_OWNER', status: 'SUSPENDED', founder: false },
      { id: 'dev', persona: 'BUSINESS_DEVELOPER', status: 'ACTIVE', founder: false },
    ];
    assert.deepEqual(
      founderCandidates(members).map((member) => member.id),
      ['owner'],
    );
    assert.deepEqual(founderCandidates(undefined), []);
  });
});

describe('documentProblem', () => {
  it('takes PDFs and photos up to 10 MB', () => {
    assert.equal(documentProblem({ type: 'application/pdf', size: 1024 }), null);
    assert.equal(documentProblem({ type: 'image/webp', size: 10 * 1024 * 1024 }), null);
    assert.equal(documentProblem({ type: 'image/gif', size: 1024 }), 'type');
    assert.equal(documentProblem({ type: 'image/png', size: 10 * 1024 * 1024 + 1 }), 'size');
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  API_KEY_BLOCK_REASONS,
  API_KEY_BLOCK_REASONS_SHOWN,
  CHANGE_REQUEST_REJECT_REASONS,
  CHANGE_REQUEST_REJECT_REASONS_HIDDEN,
  apiKeyBlockReasonLabel,
  reasonBody,
  reasonProblem,
  rejectReasonLabel,
} from '../src/utils/reasons.ts';

describe('the reason lists, as Core takes them', () => {
  it('blocks a key for the four reasons, the Owner told only of an exposed key', () => {
    assert.deepEqual(
      [...API_KEY_BLOCK_REASONS],
      ['KEY_EXPOSED', 'UNUSUAL_TRAFFIC', 'TERMS_VIOLATION', 'OTHER'],
    );
    assert.deepEqual([...API_KEY_BLOCK_REASONS_SHOWN], ['KEY_EXPOSED']);
  });

  it('rejects a change request for the five reasons, fraud kept from the Owner', () => {
    assert.deepEqual(
      [...CHANGE_REQUEST_REJECT_REASONS],
      ['DOCUMENTS_MISMATCH', 'INCOMPLETE', 'AGAINST_RULES', 'SUSPECTED_FRAUD', 'OTHER'],
    );
    assert.deepEqual([...CHANGE_REQUEST_REJECT_REASONS_HIDDEN], ['SUSPECTED_FRAUD']);
  });
});

describe('reason labels', () => {
  it('reads each block reason in plain words', () => {
    assert.deepEqual(API_KEY_BLOCK_REASONS.map(apiKeyBlockReasonLabel), [
      'Key exposed',
      'Unusual traffic',
      'Terms violation',
      'Other',
    ]);
  });

  it('reads each reject reason in plain words', () => {
    assert.deepEqual(CHANGE_REQUEST_REJECT_REASONS.map(rejectReasonLabel), [
      "Documents don't match",
      'Missing details',
      'Not allowed by the rules',
      'Suspected fraud',
      'Other',
    ]);
  });

  it('reads a code this build does not know as its words', () => {
    assert.equal(apiKeyBlockReasonLabel('LEGAL_HOLD'), 'Legal hold');
    assert.equal(rejectReasonLabel('WRONG_PAPERS'), 'Wrong papers');
  });
});

describe('what stops a reason from being sent', () => {
  it('needs a reason picked', () => {
    assert.equal(reasonProblem(null, ''), 'Pick a reason.');
  });

  it('needs a note with Other, blank space not counting', () => {
    assert.equal(reasonProblem('OTHER', '   '), 'Other needs a note.');
    assert.equal(reasonProblem('OTHER', 'Shared on a public repo'), null);
  });

  it('takes any other reason without a note', () => {
    assert.equal(reasonProblem('KEY_EXPOSED', ''), null);
    assert.equal(reasonProblem('SUSPECTED_FRAUD', ''), null);
  });

  it('keeps the note to 500 characters once trimmed', () => {
    assert.equal(reasonProblem('INCOMPLETE', ` ${'a'.repeat(500)} `), null);
    assert.equal(reasonProblem('INCOMPLETE', 'a'.repeat(501)), 'Keep the note to 500 characters.');
  });
});

describe('the body sent to Core', () => {
  it('sends the note trimmed, and none when it is blank', () => {
    assert.deepEqual(reasonBody('KEY_EXPOSED', '  leaked in a log  '), {
      reasonCode: 'KEY_EXPOSED',
      note: 'leaked in a log',
    });
    assert.deepEqual(reasonBody('INCOMPLETE', '   '), { reasonCode: 'INCOMPLETE' });
  });
});

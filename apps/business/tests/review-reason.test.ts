import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { reviewReasonParts } from '../src/app/settings/domain/reviewReason.ts';

describe("a System Admin's reason on a rejected change request", () => {
  it("shows the picked reason in the page language and the note without Core's words", () => {
    assert.deepEqual(
      reviewReasonParts({
        status: 'REJECTED',
        reviewReasonCode: 'INCOMPLETE',
        reviewReason: 'Some details are missing: add the tax number',
      }),
      { reason: 'Missing details', note: 'add the tax number' },
    );
    assert.deepEqual(
      reviewReasonParts({
        status: 'REJECTED',
        reviewReasonCode: 'AGAINST_RULES',
        reviewReason: "OctaP's rules don't allow this change",
      }),
      { reason: 'Not allowed by the rules', note: null },
    );
  });

  it('keeps an internal reason as the one sentence Core sends, with no code', () => {
    assert.deepEqual(
      reviewReasonParts({
        status: 'REJECTED',
        reviewReasonCode: null,
        reviewReason: "The request doesn't meet OctaP's requirements",
      }),
      { reason: null, note: "The request doesn't meet OctaP's requirements" },
    );
  });

  it('reads an approved request as its words only', () => {
    assert.deepEqual(
      reviewReasonParts({ status: 'APPROVED', reviewReasonCode: 'OTHER', reviewReason: 'Fine' }),
      { reason: null, note: 'Fine' },
    );
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { canVerifyWithApplication } from '../src/app/features/dashboard/pages/requests/verifyByHand.ts';

const application = {
  requestType: 'CREATE_ORGANIZATION',
  pending: true,
  organizationType: 'INDIVIDUAL_HOUSEHOLD',
  legalName: null,
  verificationStatus: 'NOT_VERIFIED',
  claimConflict: null,
};

describe('approving an application and verifying it by hand', () => {
  it('is offered on a waiting application whose eKYC has not passed', () => {
    assert.equal(canVerifyWithApplication(application), true);
    assert.equal(
      canVerifyWithApplication({
        ...application,
        organizationType: 'COMPANY',
        legalName: 'CÔNG TY TNHH A',
      }),
      true,
    );
  });

  it('is not offered once decided, or for another kind of request', () => {
    assert.equal(canVerifyWithApplication({ ...application, pending: false }), false);
    assert.equal(
      canVerifyWithApplication({ ...application, requestType: 'UPDATE_IDENTITY' }),
      false,
    );
  });

  it('is not offered when the check is verified, waits in review or is still loading', () => {
    for (const verificationStatus of ['VERIFIED', 'IN_REVIEW', 'REJECTED', undefined])
      assert.equal(canVerifyWithApplication({ ...application, verificationStatus }), false);
  });

  it('is not offered when another account holds the tax ID or CCCD', () => {
    assert.equal(canVerifyWithApplication({ ...application, claimConflict: 'NATIONAL_ID' }), false);
  });

  it('waits for a company’s legal name from the business register', () => {
    assert.equal(
      canVerifyWithApplication({ ...application, organizationType: 'COMPANY', legalName: null }),
      false,
    );
  });
});

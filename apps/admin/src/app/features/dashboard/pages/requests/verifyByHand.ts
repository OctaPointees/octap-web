/**
 * Whether a System Admin may approve an application and verify its organization by hand in one
 * decision (Core's `POST /v1/platform/verifications/:organizationId/approve`, audited `byHand`): a
 * waiting application whose identity check has not passed. Not while another account's verified
 * organization holds its tax ID or CCCD (Core refuses it), nor for a company whose legal name and
 * address are not filled in from the national business register yet (approving the application
 * alone is refused for it too).
 */
export function canVerifyWithApplication(input: {
  requestType: string;
  pending: boolean;
  organizationType: string | null | undefined;
  legalName: string | null | undefined;
  verificationStatus: string | null | undefined;
  claimConflict: string | null | undefined;
}): boolean {
  return (
    input.pending &&
    input.requestType === 'CREATE_ORGANIZATION' &&
    input.verificationStatus === 'NOT_VERIFIED' &&
    !input.claimConflict &&
    !(input.organizationType === 'COMPANY' && !input.legalName)
  );
}

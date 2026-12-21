/** The reasons a System Admin picks from, by what they decide (keys under `requests.reasons`). */
export const REASONS = {
  approveApplication: ['valid'],
  rejectApplication: [
    'detailsMismatch',
    'invalidCertificate',
    'notRepresentative',
    'unsuitableSite',
    'unsupportedBusiness',
    'suspectedFraud',
  ],
  sendBack: [
    'unreadable',
    'taxIdMismatch',
    'representativeMismatch',
    'letterIncomplete',
    'expired',
  ],
} as const;

export type ReasonList = keyof typeof REASONS;

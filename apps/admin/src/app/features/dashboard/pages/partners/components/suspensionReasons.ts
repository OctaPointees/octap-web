import type { OrganizationSuspensionReason } from '@octap/internal-sdk';

/**
 * Suspend or close at once only for these: Core refuses 0 days' notice for the others, and closes
 * an organization at once only for these (#19).
 */
export const IMMEDIATE: readonly OrganizationSuspensionReason[] = [
  'SUSPECTED_FRAUD',
  'SECURITY_INCIDENT',
  'LEGAL_REQUEST',
];
export const REASONS: readonly OrganizationSuspensionReason[] = [
  'UNPAID_LICENSE',
  'TERMS_VIOLATION',
  'SUSPECTED_FRAUD',
  'SECURITY_INCIDENT',
  'LEGAL_REQUEST',
  'OTHER',
];

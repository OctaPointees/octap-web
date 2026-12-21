/**
 * Asking to change the organization's legal details (`UPDATE_IDENTITY`, role gaps): a System Admin
 * reviews it. A new representative, a new CCCD or setting the organization type means OctaP checks
 * the person again, so the organization goes back to Not verified once it is approved. The CCCD is
 * typed once and sent; the console never shows it whole, and Core keeps only its last four digits.
 * Plain functions with no React, so `node --test` can check them.
 */
import type { IdentityChangePayload } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

export type OrganizationType = NonNullable<IdentityChangePayload['organizationType']>;

/** The legal details on file, as the organization reads them. */
export interface LegalDetails {
  organizationType: OrganizationType | null;
  legalName: string | null;
  taxId: string | null;
  representativeName: string | null;
}

/** What the Owner typed; blank means "keep it". */
export interface IdentityDraft {
  organizationType: OrganizationType | '';
  legalName: string;
  taxId: string;
  representativeName: string;
  nationalId: string;
}

export const EMPTY_IDENTITY_DRAFT: IdentityDraft = {
  organizationType: '',
  legalName: '',
  taxId: '',
  representativeName: '',
  nationalId: '',
};

/** Core's rules (`organization-identity.rules.ts`): 160 characters, a tax ID, a 12-digit CCCD. */
const TEXT_MAX = 160;
const TAX_ID = /^[A-Za-z0-9][A-Za-z0-9-]{1,30}[A-Za-z0-9]$/;
const NATIONAL_ID = /^\d{12}$/;

/** The request to send, whether it means verifying again, or the problem to fix first. */
export function identityChange(
  current: LegalDetails,
  draft: IdentityDraft,
): { payload: IdentityChangePayload; reverify: boolean } | { problem: string } {
  const payload: IdentityChangePayload = {};
  // The type is set only when there is none yet: Core refuses to change one already set.
  if (draft.organizationType && !current.organizationType)
    payload.organizationType = draft.organizationType;
  const type = payload.organizationType ?? current.organizationType;
  for (const key of ['legalName', 'taxId', 'representativeName'] as const) {
    const value = draft[key].trim();
    if (!value || value === (current[key] ?? '')) continue;
    if (value.length > TEXT_MAX) return { problem: t('settings.identityChange.tooLong') };
    payload[key] = value;
  }
  if (payload.taxId && !TAX_ID.test(payload.taxId))
    return { problem: t('settings.identityChange.taxIdInvalid') };
  const nationalId = draft.nationalId.replace(/\s/g, '');
  if (nationalId) {
    if (!NATIONAL_ID.test(nationalId))
      return { problem: t('settings.identityChange.nationalIdInvalid') };
    // A company has no CCCD on file: the legal representative's papers go to OctaP instead.
    if (type === 'COMPANY') return { problem: t('settings.identityChange.noCccdForCompany') };
    payload.nationalId = nationalId;
  }
  if (!Object.keys(payload).length) return { problem: t('settings.identityChange.nothingChanged') };
  return { payload, reverify: needsVerifyingAgain(payload) };
}

/** A new person or type: OctaP checks the representative again once the change is approved. */
export const needsVerifyingAgain = (payload: IdentityChangePayload) =>
  payload.representativeName !== undefined ||
  payload.nationalId !== undefined ||
  payload.organizationType !== undefined;

/**
 * A stored request's changes in words, one per field. Core keeps the CCCD's last four digits only,
 * and the console shows no more than that.
 */
export function identityRequestLines(
  payload: unknown,
  typeLabel: (type: OrganizationType) => string,
): string[] {
  const value = (payload ?? {}) as Record<string, unknown>;
  const text = (key: string) => (typeof value[key] === 'string' ? (value[key] as string) : null);
  return [
    text('organizationType') &&
      t('settings.identityChange.lineType', {
        value: typeLabel(text('organizationType') as OrganizationType),
      }),
    text('legalName') && t('settings.identityChange.lineLegalName', { value: text('legalName') }),
    text('taxId') && t('settings.identityChange.lineTaxId', { value: text('taxId') }),
    text('representativeName') &&
      t('settings.identityChange.lineRepresentative', { value: text('representativeName') }),
    text('nationalIdLast4') &&
      t('settings.identityChange.lineCccd', { last4: text('nationalIdLast4') }),
  ].filter((line): line is string => !!line);
}

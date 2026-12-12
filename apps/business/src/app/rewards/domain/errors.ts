import { OctapError } from '@octap/internal-sdk';
import type { DraftErrors, DraftField } from './draft';
import { t } from '@octap/shared/i18n';

/**
 * Core answers a 400 or 409 with one sentence that starts with the field it is about. Map it to
 * the form field, so the message shows under the right input.
 */
export function fieldOfCoreError(message: string): DraftField | 'form' {
  const rules: [RegExp, DraftField][] = [
    [/^code\b|code .*already exists|^Voucher with code/i, 'code'],
    [/^title\b|^code, title/i, 'title'],
    [/^description\b|must fit in \d+ bytes/i, 'description'],
    [/^pointsCost\b/i, 'pointsCost'],
    [/^discountValue\b|^Percentage discount/i, 'value'],
    [/^totalSupply\b|^Supply cannot/i, 'totalSupply'],
    [/^perMemberLimit\b/i, 'perMemberLimit'],
    [/^validForDays\b/i, 'validForDays'],
    [/^startsAt\b/i, 'startsOn'],
    [/^expiresAt\b|stay valid for at least 24 hours/i, 'closesOn'],
  ];
  return rules.find(([pattern]) => pattern.test(message))?.[1] ?? 'form';
}

/** Every error the form can show from a failed Core request, keyed by the field it is about. */
export function coreErrors(error: unknown): DraftErrors {
  if (!(error instanceof Error)) return {};
  if (!(error instanceof OctapError)) return { form: error.message };
  if (error.status === 403) return { form: t('rewards.errors.youCantMakeThisChangeTo') };
  if (error.status === 422)
    return { form: t('rewards.errors.thisOrganizationHasNoLoyaltyProgram') };
  // No status means no answer at all: offline, CORS or the 30 second timeout.
  if (error.status === null || error.status >= 500)
    return { form: t('rewards.errors.coreCouldNotCompleteTheRequest') };
  return { [fieldOfCoreError(error.message)]: error.message };
}

/** One message for a toast. */
export const coreMessage = (error: unknown) =>
  Object.values(coreErrors(error))[0] ?? t('rewards.errors.somethingWentWrong');

/** Shown when a review has no submission id: the list was loaded before it was sent. */
export const MISSING_APPROVAL = () => t('rewards.errors.thisSubmissionIsNotInThe');

/**
 * Core's answer when the organization's approval setting changed under the user: approval was
 * turned on (activate refused, 403) or off (submit refused, 409). Says what to do now, or
 * `undefined` for any other error.
 */
export function approvalChangeMessage(error: unknown): string | undefined {
  if (!(error instanceof OctapError)) return undefined;
  if (error.status === 403 && /requires approval/i.test(error.message))
    return t('rewards.errors.approvalIsNowRequiredInThis');
  if (error.status === 409 && /does not require approval/i.test(error.message))
    return t('rewards.errors.approvalIsNowOffInThis');
  return undefined;
}

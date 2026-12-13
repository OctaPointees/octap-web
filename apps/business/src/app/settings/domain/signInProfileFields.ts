import type { ConsoleOrganizationsSignInProfileFieldsResponse } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

/** A detail or marketing channel the sign-in page can ask a customer new to the store about. */
export type SignInProfileField = ConsoleOrganizationsSignInProfileFieldsResponse['fields'][number];

/** Details about the customer, in the sign-in page's order. Each is optional for the customer. */
export const DETAIL_FIELDS: readonly SignInProfileField[] = [
  'DATE_OF_BIRTH',
  'GENDER',
  'ADDRESS',
  'OCCUPATION',
  'MONTHLY_INCOME',
  'MARITAL_STATUS',
];

/** Opt-in boxes, one per channel: the customer ticks the ones they want offers on. */
export const MARKETING_FIELDS: readonly SignInProfileField[] = [
  'MARKETING_EMAIL',
  'MARKETING_SMS',
  'MARKETING_ZALO',
];

/** Everything the console can switch, in the sign-in page's order. */
export const SIGN_IN_PROFILE_FIELDS: readonly SignInProfileField[] = [
  ...DETAIL_FIELDS,
  ...MARKETING_FIELDS,
];

/** The switch's name and what it asks the customer for. */
export const profileFieldLabel = (field: SignInProfileField) =>
  t(`settings.signInProfileFields.label.${field}`);
export const profileFieldHint = (field: SignInProfileField) =>
  t(`settings.signInProfileFields.hint.${field}`);

/** The switched-on fields, in the page's order: what is saved, whatever order they were switched on in. */
export const orderedFields = (chosen: readonly SignInProfileField[]) =>
  SIGN_IN_PROFILE_FIELDS.filter((field) => chosen.includes(field));

/** Whether two lists switch on the same fields. */
export const sameFields = (a: readonly SignInProfileField[], b: readonly SignInProfileField[]) =>
  orderedFields(a).join() === orderedFields(b).join();

/**
 * The list to save. Core replaces the whole list, so a field this console doesn't know yet (Core
 * added it later) stays as it was saved instead of being switched off by a save.
 */
export const fieldsToSave = (
  chosen: readonly SignInProfileField[],
  saved: readonly SignInProfileField[],
) => [
  ...orderedFields(chosen),
  ...saved.filter((field) => !SIGN_IN_PROFILE_FIELDS.includes(field)),
];

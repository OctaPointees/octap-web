import type { ConsoleOrganizationsSignInProfileFieldsResponse } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

/** `DATE_OF_BIRTH`, `GENDER` or `ADDRESS`. */
export type SignInProfileField = ConsoleOrganizationsSignInProfileFieldsResponse['fields'][number];

/** What a store may ask a new customer for besides name and phone, in the sign-in page's order. */
export const SIGN_IN_PROFILE_FIELDS: readonly SignInProfileField[] = [
  'DATE_OF_BIRTH',
  'GENDER',
  'ADDRESS',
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

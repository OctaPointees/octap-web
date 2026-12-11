import type { OctapClient } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

export type OrganizationList = Awaited<ReturnType<OctapClient['platform']['listOrganizations']>>;

/** The partner table's columns, by the name the Display Columns menu shows (the table's headers). */
export const partnerColumns = () => [
  t('partners.partnerDataTable.organization'),
  t('partners.partnerDataTable.companyInformation'),
  t('partners.partnerDataTable.created'),
  t('partners.partnerDataTable.programProvisioning'),
  t('partners.partnerDataTable.status'),
];

import type { OctapClient } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

export type OrganizationList = Awaited<ReturnType<OctapClient['platform']['listOrganizations']>>;

/** The partner table's columns, by the name the Columns menu shows (the table's headers). */
export const partnerColumns = () => [
  t('partners.partnerDataTable.organization'),
  t('partners.partnerDataTable.companyInformation'),
  t('partners.partnerDataTable.created'),
  t('partners.partnerDataTable.programProvisioning'),
  t('partners.partnerDataTable.openDisputes'),
  t('partners.partnerDataTable.status'),
];

const DAY_MS = 86_400_000;

/** Whole days since `iso`, never below 0: how long a member's dispute has waited. */
export const daysSince = (iso: string, now = Date.now()) =>
  Math.max(0, Math.floor((now - Date.parse(iso)) / DAY_MS));

/** An oldest open dispute this many days old reads as a business leaving its members waiting. */
export const STALLED_DISPUTE_DAYS = 7;

/** What each organization type reads as. */
export const ORGANIZATION_TYPE_LABELS: Record<string, string> = {
  get COMPANY() {
    return t('partners.partnerDetailsPanel.company');
  },
  get INDIVIDUAL_HOUSEHOLD() {
    return t('partners.partnerDetailsPanel.individualHousehold');
  },
};

export type Tone = 'success' | 'info' | 'warning' | 'error' | 'neutral';

export const TONE_BADGES: Record<Tone, string> = {
  success: 'badge-success badge-soft',
  info: 'badge-info badge-soft',
  warning: 'badge-warning badge-outline bg-warning/5',
  error: 'badge-error badge-soft',
  neutral: 'badge-ghost',
};

/** What each organization status reads as, with its tone: the list's badge and the banner's. */
export const ORGANIZATION_STATUS_BADGES: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: {
    get label() {
      return t('partners.partnerDataTable.active');
    },

    tone: 'success',
  },
  PENDING_APPROVAL: {
    get label() {
      return t('partners.partnerDataTable.pendingApproval');
    },

    tone: 'warning',
  },
  SUSPENDED: {
    get label() {
      return t('partners.partnerDataTable.suspended');
    },

    tone: 'error',
  },
  ARCHIVED: {
    get label() {
      return t('partners.partnerDataTable.archived');
    },

    tone: 'neutral',
  },
};

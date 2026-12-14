import { t } from '@octap/shared/i18n';
/** What each change request is called in the back-office, instead of its raw type. */
const REQUEST_TYPE_LABELS: Record<string, string> = {
  get CREATE_ORGANIZATION() {
    return t('requests.labels.newOrganization');
  },
  get PROVISION_PROGRAM() {
    return t('requests.labels.programSetUp');
  },
  get BUDGET_TOP_UP() {
    return t('requests.labels.budgetTopUp');
  },
  get UPDATE_EARN_RATE() {
    return t('requests.labels.earnRateChange');
  },
  get UPDATE_POINT_VALUE() {
    return t('requests.labels.pointValueChange');
  },
  get UPDATE_POINT_EXPIRY() {
    return t('requests.labels.pointExpiryChange');
  },
  get UPDATE_NOTICE_PERIOD() {
    return t('requests.labels.noticePeriodChange');
  },
  get PROGRAM_CAP_CHANGE() {
    return t('requests.labels.budgetCapChange');
  },
  get TRANSFER_OWNERSHIP() {
    return t('requests.labels.ownershipTransfer');
  },
  get UPDATE_IDENTITY() {
    return t('requests.labels.legalIdentityChange');
  },
  get UPDATE_PROFILE() {
    return t('requests.labels.profileChange');
  },
  get SUSPEND() {
    return t('requests.labels.suspendOrganization');
  },
  get REINSTATE() {
    return t('requests.labels.reinstateOrganization');
  },
  get DEACTIVATE() {
    return t('requests.labels.deactivateOrganization');
  },
};

/** The label for a request type; an unknown type reads as words rather than an enum. */
export function requestTypeLabel(type: string): string {
  const label = REQUEST_TYPE_LABELS[type];
  if (label) return label;
  const words = type.toLowerCase().replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** What each request status reads as; a request its sender took back is "Withdrawn". */
const REQUEST_STATUS_LABELS: Record<string, string> = {
  get PENDING() {
    return t('requests.labels.pending');
  },
  get APPROVED() {
    return t('requests.labels.approved');
  },
  get REJECTED() {
    return t('requests.labels.rejected');
  },
  get CANCELLED() {
    return t('requests.labels.withdrawn');
  },
};

/** The badge colour for each request status; any other reads neutral. */
export const REQUEST_STATUS_TONES: Record<string, string> = {
  APPROVED: 'badge-success',
  PENDING: 'badge-warning',
  REJECTED: 'badge-error',
};

/** The label for a request status; an unknown one reads as words rather than an enum. */
export function requestStatusLabel(status: string): string {
  const label = REQUEST_STATUS_LABELS[status];
  if (label) return label;
  const words = status.toLowerCase().replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

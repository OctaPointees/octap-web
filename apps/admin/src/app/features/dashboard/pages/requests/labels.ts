/** What each change request is called in the back-office, instead of its raw type. */
const REQUEST_TYPE_LABELS: Record<string, string> = {
  CREATE_ORGANIZATION: 'New organization',
  PROVISION_PROGRAM: 'Program set-up',
  BUDGET_TOP_UP: 'Budget top-up',
  UPDATE_EARN_RATE: 'Earn rate change',
  UPDATE_POINT_VALUE: 'Point value change',
  UPDATE_POINT_EXPIRY: 'Point expiry change',
  UPDATE_NOTICE_PERIOD: 'Notice period change',
  PROGRAM_CAP_CHANGE: 'Budget cap change',
  TRANSFER_OWNERSHIP: 'Ownership transfer',
  UPDATE_IDENTITY: 'Legal identity change',
  UPDATE_PROFILE: 'Profile change',
  SUSPEND: 'Suspend organization',
  REINSTATE: 'Reinstate organization',
  DEACTIVATE: 'Deactivate organization',
};

/** The label for a request type; an unknown type reads as words rather than an enum. */
export function requestTypeLabel(type: string): string {
  const label = REQUEST_TYPE_LABELS[type];
  if (label) return label;
  const words = type.toLowerCase().replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

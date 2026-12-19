import { useOrganization } from './useOrganization';

/**
 * The date the organization closes on, while a closing is scheduled and not paused (#19); otherwise
 * `null`. Until then Core refuses a new campaign or a campaign starting (409 `ORGANIZATION_CLOSING`),
 * so pages turn those actions off and say why.
 */
export function useClosingDate(): string | null {
  const { membership } = useOrganization();
  const scheduled = membership.scheduledClosure;
  return scheduled && !scheduled.paused && scheduled.closesAt ? scheduled.closesAt : null;
}

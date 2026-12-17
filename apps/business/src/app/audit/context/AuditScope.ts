import { createContext, useContext } from 'react';
import { useCurrentOrganization } from '@/app/organization/hooks/useOrganization';

/**
 * Whose sealed records the audit pages read. Inside an open organization that is the organization
 * in the URL; for an archived one (#19), `ArchivedAuditPage` provides it, since an archived
 * organization has no membership in the identity: Core still lets its Owners list, check and export
 * the sealed days, and nothing else.
 */
export interface AuditScope {
  organizationId: string;
  slug: string;
  owner: boolean;
  /** Closed for good: read-only, no Google Drive copy, no action history. */
  archived: boolean;
}

export const AuditScopeContext = createContext<AuditScope | null>(null);

/** The archived organization's scope, or the organization in the URL. */
export function useAuditScope(): AuditScope {
  const archived = useContext(AuditScopeContext);
  const current = useCurrentOrganization();
  if (archived) return archived;
  if (!current) throw new Error('useAuditScope() must be used under an organization.');
  return {
    organizationId: current.organizationId,
    slug: current.slug,
    owner: current.owner,
    archived: false,
  };
}

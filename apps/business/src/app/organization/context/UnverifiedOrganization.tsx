import { useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigate, Outlet, useParams } from 'react-router';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { organizationKeys } from '../utils';
import { OrganizationContext, type CurrentOrganization } from './OrganizationContext';

/**
 * An active organization under `/verify/:organizationId`, for the few cards Core keeps open before it
 * is verified: closing it and changing its founder. Shows nothing until it loads, or to someone who
 * is not on its team (an applicant's organization isn't active yet).
 */
export function UnverifiedOrganization({
  organizationId,
  children,
}: {
  organizationId: string;
  children: ReactNode;
}) {
  const { identity, api } = useAuth();
  const membership = identity?.organizations.find((org) => org.organizationId === organizationId);
  const { data: organization } = useQuery({
    queryKey: organizationKeys.detail(organizationId),
    queryFn: () => unwrap(api.console.organization({ organizationId })),
    enabled: !!membership,
  });
  const value = useMemo<CurrentOrganization | null>(
    () =>
      membership && organization
        ? {
            organizationId,
            slug: membership.slug,
            membership,
            organization,
            owner: membership.persona === 'BUSINESS_OWNER',
            revision: 0,
          }
        : null,
    [organizationId, membership, organization],
  );
  if (!value) return null;
  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}

/** Route element for the pages below `/verify/:organizationId` that need the organization. */
export function UnverifiedOrganizationRoute() {
  const { organizationId = '' } = useParams();
  const { identity } = useAuth();
  if (!identity?.organizations.some((org) => org.organizationId === organizationId))
    return <Navigate to="/organizations" replace />;
  return (
    <UnverifiedOrganization organizationId={organizationId}>
      <Outlet />
    </UnverifiedOrganization>
  );
}

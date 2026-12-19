import { Fragment, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, Outlet, useLocation, useParams } from 'react-router';
import { AccountControls, unwrap, useAuth } from '@octap/shared/authentication';
import { organizationKeys } from '../utils';
import { OrganizationContext, type CurrentOrganization } from './OrganizationContext';
import { t } from '@octap/shared/i18n';

/**
 * Route element for `/organizations/:slug`: loads that organization and provides it to the pages
 * below. Core is still called by ID, taken from the user's membership. A link that uses the
 * organization's ID instead of its slug is redirected to the slug; an organization the user does
 * not belong to sends them to the list, and one that isn't verified to its verification.
 */
export function OrganizationProvider() {
  const { slug = '' } = useParams();
  const { pathname, search, hash } = useLocation();
  const { identity, api } = useAuth();
  const organizations = identity?.organizations ?? [];
  const membership = organizations.find((org) => org.slug === slug);
  const byId = membership ? undefined : organizations.find((org) => org.organizationId === slug);
  const organizationId = membership?.organizationId ?? '';
  // Active but not verified (made before eKYC, or its identity changed): Core opens little more than
  // its verification, so its pages send you there instead (`VERIFICATION_REQUIRED`). Core says when
  // that applies: where eKYC isn't set up, nothing is blocked.
  const unverified = !!membership?.verificationRequired;
  const query = useQuery({
    queryKey: organizationKeys.detail(organizationId),
    queryFn: () => unwrap(api.console.organization({ organizationId })),
    enabled: !!membership && !unverified,
  });

  const organization = query.data;
  // Counts real changes only. A reload that finds nothing new keeps the same object (React Query
  // shares unchanged data), so coming back to the tab doesn't reset a form someone is filling in.
  const [seen, setSeen] = useState({ organization, revision: 0 });
  if (organization !== seen.organization) setSeen({ organization, revision: seen.revision + 1 });
  const revision = seen.revision;
  const value = useMemo<CurrentOrganization | null>(
    () =>
      membership && organization
        ? {
            organizationId,
            slug,
            membership,
            organization,
            owner: organization.persona === 'BUSINESS_OWNER',
            revision,
          }
        : null,
    [organizationId, slug, membership, organization, revision],
  );

  if (byId) {
    // Same page, with the slug in place of the ID: /organizations/<id>/... becomes /<slug>/...
    const [, root, , ...rest] = pathname.split('/');
    const to = ['', root, byId.slug, ...rest].join('/') + search + hash;
    return <Navigate to={to} replace />;
  }
  if (!membership) return <Navigate to="/organizations" replace />;
  if (unverified) return <Navigate to={`/verify/${organizationId}`} replace />;
  if (!value)
    return <OrganizationLoading error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <OrganizationContext.Provider value={value}>
      {/* A different organization starts its pages fresh. */}
      <Fragment key={organizationId}>
        <Outlet />
      </Fragment>
    </OrganizationContext.Provider>
  );
}

function OrganizationLoading({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col place-center gap-6 p-4">
      <div className="flex w-full max-w-md flex-col place-center gap-8 rounded-box p-8 text-center backdrop-blur-2xl">
        <img src="/favicon.svg" className="size-24" alt="" />
        {error ? (
          <div role="alert" className="flex flex-col gap-3">
            <p className="font-semibold">
              {t('organization.organizationProvider.thisOrganizationCouldNotBeLoaded')}
            </p>
            <p className="text-sm opacity-75">{error.message}</p>
            <div className="flex items-center justify-center gap-4">
              <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>
                {t('organization.organizationProvider.retry')}
              </button>
              <Link className="link" to="/organizations">
                {t('organization.organizationProvider.backToOrganizations')}
              </Link>
            </div>
          </div>
        ) : (
          <div role="status" className="flex flex-col place-center gap-4">
            <span className="loading loading-spinner loading-lg" aria-hidden />
            {t('organization.organizationProvider.fetchingTheLatestDataForYou')}
          </div>
        )}
      </div>
      {error && <AccountControls />}
    </div>
  );
}

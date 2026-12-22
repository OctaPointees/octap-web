import { Routes, Route, Navigate, useLocation } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Bank,
  Bell,
  ChartLineUp,
  ClockCounterClockwise,
  IdentificationCard,
  Layout,
  ListChecks,
  ShieldCheck,
  Tag,
  UserCircle,
  Users,
  Funnel,
} from 'phosphor-react';
import { useAuth } from '@octap/shared/authentication';
import {
  AccountMenu,
  MainToolbar,
  PageHeading,
  PortalFrame,
  Slash,
  type NavOption,
  type SearchResult,
} from '@octap/shared/frame';

import { NotFoundTemplate } from '@/components/pages/NotFoundTemplate';
import { RequestsPage } from './pages/requests';
import { PeoplePage } from './pages/people';
import { RequestPage } from './pages/requests/RequestPage';
import { ObservabilityPages } from './pages/observability';
import { IndexPages } from './pages/index/index';
import { PartnersPages } from './pages/partners';
import { BillingPages } from './pages/billing';
import { useUnmatchedCount } from './pages/billing/hooks';
import { NotificationsPage } from './pages/notifications';
import { usePlatformNotificationSummary } from './pages/notifications/hooks';
import { OnboardingPage } from './pages/onboarding';
import { useVerificationQueue } from './pages/verifications/hooks';
import { VERIFICATIONS_PATH } from './pages/requests/queue';
import { StatusBar } from '@/components/layout/StatusBar';
import { t } from '@octap/shared/i18n';
import { LanguageToggle } from '@octap/shared/language';

/** Organizations whose name or slug matches what was typed, for the toolbar's search. */
function useOrganizationSearch(q: string) {
  const { api } = useAuth();
  const query = q.trim();
  return useQuery({
    queryKey: ['search', 'organizations', query],
    queryFn: async (): Promise<SearchResult[]> => {
      const response = await api.platform.listOrganizations({ q: query, limit: 8 });
      if (response.error) throw response.error;
      return (response.data.items ?? []).map((organization) => ({
        id: organization.id,
        title: organization.name,
        subtitle: organization.slug,
        type: t('dashboard.dashboard.typeOrg'),
        to: `/partners/${organization.id}`,
      }));
    },
    enabled: query.length >= 2,
    staleTime: 30_000,
  });
}

export default function AdminDashboard() {
  const { pathname, search } = useLocation();
  // The organization chosen on an Observability page carries to the other two.
  const organization = new URLSearchParams(search).get('organization');
  const scoped = (path: string) =>
    organization ? `${path}?${new URLSearchParams({ organization })}` : path;
  const auth = useAuth();
  // Polled here, so the badges in the sidebar stay current on every page.
  const notifications = usePlatformNotificationSummary();
  // Transfers waiting for a System Admin, read again every minute.
  const unmatched = useUnmatchedCount();
  // eKYC checks waiting for a System Admin.
  const verifications = useVerificationQueue();

  // Grouped by the job: what waits for a decision, the organizations, money, the platform itself.
  const nav: NavOption[] = [
    { label: t('dashboard.dashboard.dashboard'), path: '/dashboard', icon: Layout, end: true },
    {
      label: t('dashboard.dashboard.requests'),
      path: '/requests',
      icon: ListChecks,
      group: t('dashboard.dashboard.groupReview'),
      // Applications and change requests waiting for a System Admin, from the notifications poll.
      // Its second tab holds active organizations' identity checks waiting too.
      badge:
        (notifications.data?.openItems.byKind.organizationApplication ?? 0) +
          (notifications.data?.openItems.byKind.changeRequest ?? 0) +
          (verifications.data?.length ?? 0) || undefined,
    },
    { label: t('dashboard.dashboard.onboarding'), path: '/onboarding', icon: Funnel },
    {
      label: t('dashboard.dashboard.notifications'),
      path: '/notifications',
      icon: Bell,
      badge: notifications.data?.openItems.total || undefined,
      adornment: (notifications.data?.unread ?? 0) > 0 && (
        <span aria-hidden className="size-2 rounded-full bg-primary ring-2 ring-base-100" />
      ),
    },
    {
      label: t('dashboard.dashboard.organizations'),
      path: '/partners',
      icon: Users,
      group: t('dashboard.dashboard.groupOrganizations'),
    },
    // One person across organizations, by exact email or phone.
    { label: t('dashboard.dashboard.people'), path: '/people', icon: UserCircle },
    {
      label: t('dashboard.dashboard.licenses'),
      path: '/billing/licenses',
      icon: IdentificationCard,
      group: t('dashboard.dashboard.groupBilling'),
    },
    {
      label: t('dashboard.dashboard.transfers'),
      path: '/billing/transfers',
      icon: Bank,
      // Bank transfers no license order matched, waiting for a System Admin.
      badge: unmatched.count || undefined,
    },
    { label: t('dashboard.dashboard.plans'), path: '/billing/plans', icon: Tag },
    {
      label: t('dashboard.dashboard.analytics'),
      path: scoped('/observability/analytics'),
      icon: ChartLineUp,
      group: t('dashboard.dashboard.groupPlatform'),
    },
    {
      label: t('dashboard.dashboard.auditLog'),
      path: scoped('/observability/audit-log'),
      icon: ClockCounterClockwise,
    },
    {
      label: t('dashboard.dashboard.adminActions'),
      path: '/observability/admin-actions',
      icon: ShieldCheck,
    },
    {
      label: t('dashboard.dashboard.requestLog'),
      path: scoped('/observability/requests'),
      icon: Activity,
    },
  ];

  return (
    <PortalFrame
      outlined
      nav={nav}
      // A new area fades in; its own sub-pages don't.
      pageKey={pathname.split('/')[1]}
      toolbar={
        <MainToolbar
          nav={nav}
          home="/dashboard"
          useResults={useOrganizationSearch}
          placeholder={t('dashboard.dashboard.searchOrganizations')}
          breadcrumb={
            <>
              <Slash />
              <span className="px-2 text-sm font-semibold">
                {t('dashboard.dashboard.backOffice')}
              </span>
            </>
          }
          actions={
            <>
              <LanguageToggle className="h-9" />
              <AccountMenu
                roles={
                  auth.identity?.user.systemRole === 'SYSTEM_ADMIN'
                    ? [t('dashboard.dashboard.systemAdmin')]
                    : []
                }
              />
            </>
          }
        />
      }
      statusBar={<StatusBar />}
    >
      <Routes>
        <Route
          path="/requests/:id"
          element={
            <>
              <PageHeading
                title={t('dashboard.dashboard.requests')}
                description={t('dashboard.dashboard.applicationsAndChangeRequestsFromOrganiz')}
              />
              <RequestPage />
            </>
          }
        />
        <Route
          path="/requests/*"
          element={
            <>
              <PageHeading
                title={t('dashboard.dashboard.requests')}
                description={t('dashboard.dashboard.applicationsAndChangeRequestsFromOrganiz')}
              />
              <RequestsPage />
            </>
          }
        />
        {/* Identity checks moved into Requests' second tab. */}
        <Route path="/verifications" element={<Navigate to={VERIFICATIONS_PATH} replace />} />
        <Route
          path="/onboarding"
          element={
            <>
              <PageHeading
                title={t('dashboard.dashboard.onboarding')}
                description={t('dashboard.dashboard.onboardingDescription')}
              />
              <OnboardingPage />
            </>
          }
        />
        <Route path="/observability/*" element={<ObservabilityPages />} />
        {/* The old System Audit page's address. */}
        <Route path="/audit/*" element={<Navigate to="/observability/audit-log" replace />} />
        <Route path="/partners/*" element={<PartnersPages />} />
        <Route path="/people" element={<PeoplePage />} />
        <Route path="/billing/*" element={<BillingPages />} />
        <Route path="/notifications" element={<NotificationsPage />} />

        <Route path="/dashboard" element={<IndexPages />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        <Route path="/*" element={<NotFoundTemplate />} />
      </Routes>
    </PortalFrame>
  );
}

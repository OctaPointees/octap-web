import { Routes, Route, Navigate, useLocation } from 'react-router';

import { Bell, ChartLineUp, CreditCard, Layout, ListChecks, Users } from 'phosphor-react';

import { NotFoundTemplate } from '@/components/pages/NotFoundTemplate';
import { TopBarNavigation } from '@/components/layout/TopBarNavigation';
import { RequestsPage } from './pages/requests';
import { ObservabilityPages } from './pages/observability';
import { IndexPages } from './pages/index/index';
import { PartnersPages } from './pages/partners';
import { BillingPages } from './pages/billing';
import { useUnmatchedCount } from './pages/billing/hooks';
import { NotificationsPage } from './pages/notifications';
import { usePlatformNotificationSummary } from './pages/notifications/hooks';
import { StatusBar } from '@/components/layout/StatusBar';
import { t } from '@octap/shared/i18n';

export default function AdminDashboard() {
  const { pathname } = useLocation();
  // Polled here, so the bell in the bar stays current on every page.
  const notifications = usePlatformNotificationSummary();
  // Transfers waiting for a System Admin, read again every minute.
  const unmatched = useUnmatchedCount();

  const nav = [
    { label: t('dashboard.dashboard.dashboard'), path: '/dashboard', icon: Layout, end: true },
    {
      label: t('dashboard.dashboard.requests'),
      path: '/requests',
      icon: ListChecks,
      // Applications and change requests waiting for a System Admin, from the notifications poll.
      badge:
        (notifications.data?.openItems.byKind.organizationApplication ?? 0) +
          (notifications.data?.openItems.byKind.changeRequest ?? 0) || undefined,
    },
    { label: t('dashboard.dashboard.organizations'), path: '/partners', icon: Users },
    {
      label: t('dashboard.dashboard.billing'),
      path: '/billing',
      icon: CreditCard,
      badge: unmatched.count || undefined,
    },
    { label: t('dashboard.dashboard.observability'), path: '/observability', icon: ChartLineUp },
    {
      label: t('dashboard.dashboard.notifications'),
      path: '/notifications',
      icon: Bell,
      badge: notifications.data?.openItems.total,
      dot: (notifications.data?.unread ?? 0) > 0,
    },
  ];

  return (
    <div className="flex flex-col screen-wrapper">
      <TopBarNavigation options={nav} subtitle={t('dashboard.dashboard.backOffice')} />

      <div className="z-0 flex-1 min-h-0 m-4 mt-0 overflow-y-auto" key={pathname}>
        <Routes>
          <Route path="/requests/*" element={<RequestsPage />} />
          <Route path="/observability/*" element={<ObservabilityPages />} />
          {/* The old System Audit page's address. */}
          <Route path="/audit/*" element={<Navigate to="/observability/audit-log" replace />} />
          <Route path="/partners/*" element={<PartnersPages />} />
          <Route path="/billing/*" element={<BillingPages />} />
          <Route path="/notifications" element={<NotificationsPage />} />

          <Route path="/dashboard" element={<IndexPages />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          <Route path="/*" element={<NotFoundTemplate />} />
        </Routes>
      </div>

      <StatusBar />
    </div>
  );
}

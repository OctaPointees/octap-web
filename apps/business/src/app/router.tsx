import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { Moved } from './settings/Moved';
import { RequireSignIn } from '@octap/shared/authentication';
import BusinessRoot from './Root';
import NotFoundPage from './NotFoundPage';
import AuthenticationEntryPoint from './auth';
import TermsPage from './terms';

import OrganizationLayout from './organization';
import { OrganizationProvider } from './organization/context/OrganizationProvider';
import { UnverifiedOrganizationRoute } from './organization/context/UnverifiedOrganization';
import OrganizationsPage from './organization/pages/OrganizationsPage';
import OnboardingPage from './organization/pages/OnboardingPage';
import VerificationPage from './organization/pages/VerificationPage';
import ApplicationResultPage from './organization/pages/ApplicationResultPage';

import WorkspaceLayout from './workspace';
import { LegacyPanelRedirect } from './workspace/LegacyPanelRedirect';
import DashboardPage from './dashboard';
import RewardsPage from './rewards';
import ImportHistoryPage from './rewards/batches/ImportHistory';
import VoucherSettingsPage from './rewards/VoucherSettingsPage';
import BatchDetailPage from './rewards/batches/BatchDetail';
import VoucherDetailPage from './rewards/detail/VoucherDetailPage';
import CampaignsPage from './campaigns/CampaignsPage';
import CampaignDetailPage from './campaigns/CampaignDetailPage';
import NotificationsPage from './notifications/NotificationsPage';
import MembersPage from './members';
import MemberDetailPage from './members/MemberDetailPage';
import TransactionsPage from './transactions';
import DisputesPage from './disputes';
import ChatPage from './assistant';
import InsightsPage from './insights';
import MembershipPage from './membership';
import ApiKeysPage from './api-keys';
import WebhooksPage from './webhooks';
import WebhookDetailPage from './webhooks/WebhookDetailPage';
import RequestLogPage from './request-log';
import TeamPage from './team';
import VerifyIdentityPage from './team/pages/VerifyIdentityPage';
import AuditPage from './audit';
import ArchivedAuditPage from './audit/pages/ArchivedAuditPage';
import SettingsLayout from './settings';
import { UnsavedChangesGuard } from './settings/components/UnsavedChangesGuard';
import { GeneralSettings, ProgramPage, SignInPage } from './settings/pages';
import McpAppsPage from './mcp-apps';
import ExportsPage from './exports';
import BillingPage from './billing';
import CheckoutPage from './billing/CheckoutPage';
import { Redraw } from '@octap/shared/language';

/**
 * Pages of one organization, under `/organizations/:slug`, one per feature. Who may do what on a
 * page is decided by the page from the user's role; the sidebar focus only filters the menu.
 */

const organizationRoutes: RouteObject[] = [
  {
    element: <WorkspaceLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'chat/:chatId?', element: <ChatPage /> },
      { path: 'vouchers', element: <RewardsPage /> },
      { path: 'vouchers/imports', element: <ImportHistoryPage /> },
      { path: 'vouchers/imports/:batchId', element: <BatchDetailPage /> },
      { path: 'vouchers/:voucherId', element: <VoucherDetailPage /> },
      // Settings that left the settings page (2026-12-20) still ask before leaving unsaved.
      {
        element: <UnsavedChangesGuard />,
        children: [
          { path: 'vouchers/settings', element: <VoucherSettingsPage /> },
          { path: 'program', element: <ProgramPage /> },
          { path: 'membership', element: <MembershipPage /> },
          { path: 'sign-in', element: <SignInPage /> },
        ],
      },
      { path: 'campaigns', element: <CampaignsPage /> },
      { path: 'campaigns/:campaignId', element: <CampaignDetailPage /> },
      { path: 'members', element: <MembersPage /> },
      { path: 'members/:memberId', element: <MemberDetailPage /> },
      { path: 'transactions', element: <TransactionsPage /> },
      { path: 'disputes', element: <DisputesPage /> },
      { path: 'insights', element: <InsightsPage /> },
      { path: 'api-keys', element: <ApiKeysPage /> },
      { path: 'webhooks', element: <WebhooksPage /> },
      { path: 'webhooks/:endpointId', element: <WebhookDetailPage /> },
      { path: 'request-log', element: <RequestLogPage /> },
      { path: 'team', element: <TeamPage /> },
      { path: 'team/verify-identity', element: <VerifyIdentityPage /> },
      { path: 'audit', element: <AuditPage /> },
      {
        path: 'settings',
        element: <SettingsLayout />,
        children: [
          { index: true, element: <GeneralSettings /> },
          // Legal information is a section of the one Settings page now.
          {
            path: 'identity',
            element: (
              <Navigate to={{ pathname: '..', hash: '#legal-identity' }} relative="path" replace />
            ),
          },
          // The loyalty program and customer sign-in moved to pages of their own (2026-12-20).
          { path: 'program', element: <Moved to="program" /> },
          // Membership levels moved to a page of their own, in the program group.
          {
            path: 'membership',
            element: <Navigate to="../../membership" relative="path" replace />,
          },
          { path: 'vouchers', element: <Moved to="vouchers/settings" /> },
          { path: 'sign-in', element: <Moved to="sign-in" /> },
          { path: '*', element: <Navigate to=".." relative="path" replace /> },
        ],
      },
      { path: 'billing', element: <BillingPage /> },
      { path: 'notifications', element: <NotificationsPage /> },
      { path: 'mcp-apps', element: <McpAppsPage /> },
      { path: 'exports', element: <ExportsPage /> },
    ],
  },
  // Buying a plan is a page of its own, with its own bar instead of the sidebar and top bar.
  { path: 'billing/checkout', element: <CheckoutPage /> },
  // The Vouchers page used to be called Rewards.
  { path: 'rewards', element: <Navigate to="../vouchers" relative="path" replace /> },
  // Pages used to be split into a Business and a Developer panel.
  { path: 'merchant/*', element: <LegacyPanelRedirect /> },
  { path: 'developer/*', element: <LegacyPanelRedirect /> },
];

const routes: RouteObject[] = [
  { path: '/', element: <AuthenticationEntryPoint /> },
  { path: '/login', element: <Navigate to="/" /> },
  // Public: linked from sign-in and the organization request form.
  { path: '/terms', element: <TermsPage /> },
  {
    element: <RequireSignIn loginPath="/" keepState />,
    children: [
      {
        element: <OrganizationLayout />,
        children: [
          { path: '/organizations', element: <OrganizationsPage /> },
          { path: '/onboarding', element: <OnboardingPage /> },
          { path: '/verify/:organizationId', element: <VerificationPage /> },
          // How an application ended: opened from its notification or the applications list.
          { path: '/applications/:requestId', element: <ApplicationResultPage /> },
          // The new founder's own eKYC, reached from the founder card on that page.
          {
            path: '/verify/:organizationId/verify-identity',
            element: <UnverifiedOrganizationRoute />,
            children: [{ index: true, element: <VerifyIdentityPage /> }],
          },
          // An archived organization's sealed records, read-only (#19).
          { path: '/archived/:slug/audit', element: <ArchivedAuditPage /> },
        ],
      },
      {
        path: '/organizations/:slug',
        element: <OrganizationProvider />,
        children: organizationRoutes,
      },
    ],
  },
  // Dashboards used to live here, before the organization was part of the URL.
  { path: '/merchant/*', element: <Navigate to="/organizations" replace /> },
  { path: '/developer/*', element: <Navigate to="/organizations" replace /> },
  { path: '*', element: <NotFoundPage /> },
];

/**
 * Each route's element is made once, here, so React would skip it when the language changes:
 * `Redraw` renders it again in place (see `LanguageBoundary`).
 */
function redrawOnLanguage(list: RouteObject[]): RouteObject[] {
  return list.map((route) => {
    const element = route.element && <Redraw>{route.element}</Redraw>;
    return route.index
      ? { ...route, element }
      : { ...route, element, children: route.children && redrawOnLanguage(route.children) };
  });
}

export const router = createBrowserRouter([
  { element: <BusinessRoot />, children: redrawOnLanguage(routes) },
]);

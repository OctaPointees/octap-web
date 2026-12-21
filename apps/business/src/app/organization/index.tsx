import { Buildings, PlusCircle } from 'phosphor-react';
import PortalLayout from '@/components/layout/PortalLayout';
import { StatusBar } from '@/app/status/components/StatusBar';
import { t } from '@octap/shared/i18n';
import { AccountNotificationBell } from './components/AccountNotificationBell';

const noSearch = () => ({ data: [], isFetching: false });

/**
 * The account-level shell around the organization list and onboarding: pages that sit above
 * any one organization, so they have no sidebar.
 */
export default function OrganizationLayout() {
  const nav = [
    {
      label: t('organization.organization.organizations'),
      path: '/organizations',
      icon: Buildings,
    },
    {
      label: t('organization.organization.organizationOnboarding'),
      path: '/onboarding',
      icon: PlusCircle,
    },
  ];
  return (
    <PortalLayout
      subtitle={t('organization.organization.octapOrganization')}
      hideSidebar
      nav={nav}
      useSearch={noSearch}
      statusBar={<StatusBar />}
      // The account's own notifications: applications, identity checks, organizations' state.
      toolbarActions={<AccountNotificationBell />}
    />
  );
}

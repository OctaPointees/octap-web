import { Buildings, PlusCircle } from 'phosphor-react';
import PortalLayout from '@/components/layout/PortalLayout';
import { StatusBar } from '@/app/status/components/StatusBar';

const noSearch = () => ({ data: [], isFetching: false });

/**
 * The account-level shell around the organization list and onboarding: pages that sit above
 * any one organization, so they have no sidebar.
 */
export default function OrganizationLayout() {
  const nav = [
    { label: 'Organizations', path: '/organizations', icon: Buildings },
    { label: 'Organization onboarding', path: '/onboarding', icon: PlusCircle },
  ];
  return (
    <PortalLayout
      subtitle="OctaP Organization"
      hideSidebar
      nav={nav}
      useSearch={noSearch}
      statusBar={<StatusBar />}
    />
  );
}

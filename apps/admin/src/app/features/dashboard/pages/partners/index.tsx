import { Route, Routes } from 'react-router';
import { PageHeading } from '@octap/shared/frame';

import { PartnersDataProvider } from './PartnersDataContext';
import { PartnerDataTable } from './components/PartnerDataTable';
import { PartnerDetailsPage } from './components/PartnerDetailsPanel';
import { PartnerFiltersPanel } from './components/PartnerFiltersPanel';
import { t } from '@octap/shared/i18n';

export function PartnersPages() {
  return (
    <PartnersDataProvider>
      <Routes>
        {/* The page lays out its own tabs: Overview, Members, API keys and Requests. */}
        <Route path="/:id/*" element={<PartnerDetailsPage />} />
        <Route path="/" element={<PartnerListPage />} />
      </Routes>
    </PartnersDataProvider>
  );
}

function PartnerListPage() {
  return (
    <div className="flex flex-col gap-3">
      <PageHeading
        title={t('partners.partners.organizations')}
        description={t('partners.partners.everyOrganizationOnOctapFindOne')}
      />
      <PartnerFiltersPanel />
      <PartnerDataTable />
    </div>
  );
}

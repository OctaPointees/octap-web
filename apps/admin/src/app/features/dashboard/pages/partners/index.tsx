import { Route, Routes } from 'react-router';
import { PageHeading } from '@octap/shared/frame';

import { PartnersDataProvider } from './PartnersDataContext';
import { PartnerDataTable } from './components/PartnerDataTable';
import { PartnerDetailsPage } from './components/PartnerDetailsPanel';
import { PartnerFiltersPanel } from './components/PartnerFiltersPanel';

export function PartnersPages() {
  return (
    <PartnersDataProvider>
      <Routes>
        {/* The page lays out its own tabs: Overview, Members and Requests. */}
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
        title="Organizations"
        description="Every organization on OctaP: find one, check its status and open it."
      />
      <PartnerFiltersPanel />
      <PartnerDataTable />
    </div>
  );
}

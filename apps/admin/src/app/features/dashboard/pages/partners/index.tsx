import { Route, Routes } from 'react-router';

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
    <div className="screen-wrapper flex gap-4">
      <PartnerFiltersPanel />
      <PartnerDataTable />
    </div>
  );
}

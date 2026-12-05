import { Navigate, Route, Routes } from 'react-router';
import { NotFoundTemplate } from '@/components/pages/NotFoundTemplate';
import { LicensesPage } from './licenses/LicensesPage';
import { LicenseDetailPage } from './licenses/LicenseDetailPage';
import { TransfersPage } from './transfers/TransfersPage';
import { TransferDetailPage } from './transfers/TransferDetailPage';
import { PlansPage } from './plans/PlansPage';

/**
 * Billing for the System Admin (OCT-332): organizations' licenses, the bank transfers that need a
 * hand, and the plans on sale. Each page lays itself out in `BillingLayout`, with its filters.
 */
export function BillingPages() {
  return (
    <Routes>
      <Route path="licenses" element={<LicensesPage />} />
      <Route path="licenses/:organizationId" element={<LicenseDetailPage />} />
      <Route path="transfers" element={<TransfersPage />} />
      <Route path="transfers/:transferId" element={<TransferDetailPage />} />
      <Route path="plans" element={<PlansPage />} />
      <Route index element={<Navigate to="licenses" replace />} />
      <Route path="*" element={<NotFoundTemplate />} />
    </Routes>
  );
}

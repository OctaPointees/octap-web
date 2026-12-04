import { Navigate, NavLink, Route, Routes } from 'react-router';
import { cn } from '@octap/shared/utils';
import { NotFoundTemplate } from '@/components/pages/NotFoundTemplate';
import { useUnmatchedCount } from './hooks';
import { LicensesPage } from './licenses/LicensesPage';
import { LicenseDetailPage } from './licenses/LicenseDetailPage';
import { TransfersPage } from './transfers/TransfersPage';
import { TransferDetailPage } from './transfers/TransferDetailPage';
import { PlansPage } from './plans/PlansPage';

/**
 * Billing for the System Admin (OCT-332): organizations' licenses, the bank transfers that need a
 * hand, and the plans on sale.
 */
export function BillingPages() {
  const unmatched = useUnmatchedCount();
  const tabs = [
    { to: 'licenses', label: 'Licenses' },
    {
      to: 'transfers',
      label: 'Transfers',
      badge: unmatched.count ? `${unmatched.count}${unmatched.more ? '+' : ''}` : null,
    },
    { to: 'plans', label: 'Plans' },
  ];
  return (
    <div className="flex flex-col gap-4 p-2">
      <nav aria-label="Billing" role="tablist" className="tabs tabs-border">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            role="tab"
            className={({ isActive }) => cn('tab gap-2', isActive && 'tab-active')}
          >
            {tab.label}
            {tab.badge && (
              <span className="badge badge-warning badge-sm" aria-label={`${tab.badge} unmatched`}>
                {tab.badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <Routes>
        <Route path="licenses" element={<LicensesPage />} />
        <Route path="licenses/:organizationId" element={<LicenseDetailPage />} />
        <Route path="transfers" element={<TransfersPage />} />
        <Route path="transfers/:transferId" element={<TransferDetailPage />} />
        <Route path="plans" element={<PlansPage />} />
        <Route index element={<Navigate to="licenses" replace />} />
        <Route path="*" element={<NotFoundTemplate />} />
      </Routes>
    </div>
  );
}

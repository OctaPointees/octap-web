import { Navigate, Route, Routes, useLocation } from 'react-router';
import { NotFoundTemplate } from '@/components/pages/NotFoundTemplate';
import { AnalyticsPage } from './analytics/AnalyticsPage';
import { AuditLogPage } from './audit-log/AuditLogPage';
import { AdminActionsPage } from './admin-actions/AdminActionsPage';
import { RequestLogPage } from './request-log/RequestLogPage';
import { RequestDetailPage } from './request-log/RequestDetailPage';

/**
 * Platform observability for the System Admin: how businesses are doing, what changed in
 * an organization, what System Admins did, and what the integrations are calling. Each page lays itself out like Partners,
 * its tabs in the left column. The chosen organization stays in the address (`?organization=`).
 */
export function ObservabilityPages() {
  const { search } = useLocation();
  return (
    <Routes>
      <Route path="analytics" element={<AnalyticsPage />} />
      <Route path="audit-log" element={<AuditLogPage />} />
      <Route path="admin-actions" element={<AdminActionsPage />} />
      <Route path="requests" element={<RequestLogPage />} />
      <Route path="requests/:requestId" element={<RequestDetailPage />} />
      <Route
        index
        element={<Navigate to={{ pathname: '/observability/analytics', search }} replace />}
      />
      <Route path="*" element={<NotFoundTemplate />} />
    </Routes>
  );
}

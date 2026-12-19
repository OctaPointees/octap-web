import { Navigate, useLocation } from 'react-router';

/**
 * An old `settings/…` address of a page that moved to the sidebar (2026-12-20): leads to the page,
 * keeping the query and the hash.
 */
export function Moved({ to }: { to: 'program' | 'sign-in' | 'vouchers/settings' }) {
  const { search, hash } = useLocation();
  return <Navigate to={`../../${to}${search}${hash}`} relative="path" replace />;
}

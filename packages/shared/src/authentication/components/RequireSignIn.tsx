import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../hooks/useAuth';

/**
 * Route guard: renders the child routes when signed in, otherwise goes to the login page.
 * `keepState` carries the router state along, so a flow like an invitation survives switching
 * Google accounts. The page asked for goes along as `from` (path, query and hash), so the login
 * page can return to it, e.g. a member a link opens.
 */
export function RequireSignIn({
  loginPath = '/login',
  keepState = false,
}: {
  loginPath?: string;
  keepState?: boolean;
}) {
  const { identity } = useAuth();
  const { state, pathname, search, hash } = useLocation();
  const from = pathname + search + hash;
  const kept = keepState && state && typeof state === 'object' ? (state as object) : {};
  return identity ? <Outlet /> : <Navigate to={loginPath} replace state={{ ...kept, from }} />;
}

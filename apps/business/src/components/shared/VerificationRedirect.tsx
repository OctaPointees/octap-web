import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { setVerificationRequiredHandler, useAuth } from '@octap/shared/authentication';

/**
 * Core refused a console request with `VERIFICATION_REQUIRED`: the organization is active but not
 * verified (made before eKYC, or its identity changed). Mounted once: it reloads who you are, so the
 * organization list shows it as not verified, and opens its verification page.
 */
export function VerificationRedirect() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { refresh } = useAuth();

  useEffect(
    () =>
      setVerificationRequiredHandler((organizationId) => {
        const target = `/verify/${organizationId}`;
        if (pathname === target) return;
        void refresh().catch(() => undefined);
        navigate(target, { replace: true });
      }),
    [navigate, pathname, refresh],
  );
  return null;
}

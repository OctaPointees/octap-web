import type { ConsoleIdentity } from '@octap/shared/authentication';
import { ShieldStar } from 'phosphor-react';
import shieldAnimation from 'react-useanimations/lib/shield';
import type { NavOption } from './SidePanel';

// The back-office is its own host in production (admin.octap.biz); a relative `/admin` would open
// the console's own not-found page.
export const ADMIN_PORTAL_URL =
  import.meta.env.VITE_ADMIN_PORTAL_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000/admin' : 'https://admin.octap.biz');

/** The admin portal link, for System Admins only. It opens another app, so it is `external`. */
export function platformAdminLinks(identity?: ConsoleIdentity): NavOption[] {
  return identity?.user.systemRole === 'SYSTEM_ADMIN'
    ? [
        {
          label: 'Platform administration',
          path: ADMIN_PORTAL_URL,
          icon: ShieldStar,
          animation: shieldAnimation,
          external: true,
        },
      ]
    : [];
}

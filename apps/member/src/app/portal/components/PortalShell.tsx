import { useEffect, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router';
import { House, Ticket, UserCircle } from 'phosphor-react';
import { cn } from '@octap/shared/utils';
import { MemberShell } from '@/app/layout/MemberShell';
import { OfflineNote } from './PortalStates';

const TABS = [
  { to: '/', label: 'My shops', icon: House, end: true },
  { to: '/vouchers', label: 'Vouchers', icon: Ticket, end: false },
  { to: '/account', label: 'Account', icon: UserCircle, end: false },
] as const;

/**
 * A signed-in portal page: the member frame with My shops · Vouchers · Account in its top bar on a
 * tablet or desktop, and as a tab bar at the bottom of a phone's screen.
 */
export function PortalShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  // A new page starts at its top, not where the last one was scrolled to.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <>
      <MemberShell nav={<TopNav />}>
        <OfflineNote />
        {children}
        {/* Room for the phone's tab bar, so the last line never sits under it. */}
        <div className="h-16 shrink-0 md:hidden" aria-hidden />
      </MemberShell>
      <nav
        aria-label="Portal"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-base-300 bg-base-100 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-3">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium',
                    isActive ? 'text-primary' : 'text-base-content/60',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={22} weight={isActive ? 'fill' : 'regular'} aria-hidden />
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

/** The same three places, in the top bar from tablet width up. */
function TopNav() {
  return (
    <nav aria-label="Portal" className="hidden items-center gap-1 md:flex">
      {TABS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              'btn btn-ghost btn-sm h-10 gap-2 font-medium',
              isActive ? 'btn-active text-primary' : 'text-base-content/70',
            )
          }
        >
          {({ isActive }) => (
            <>
              <Icon size={18} weight={isActive ? 'fill' : 'regular'} aria-hidden />
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

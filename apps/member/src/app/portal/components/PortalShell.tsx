import { useEffect, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router';
import { House, Ticket, UserCircle } from 'phosphor-react';
import { cn } from '@octap/shared/utils';
import { MemberShell } from '@/app/layout/MemberShell';
import { OfflineNote } from './PortalStates';

const TABS = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/vouchers', label: 'Vouchers', icon: Ticket, end: false },
  { to: '/account', label: 'Account', icon: UserCircle, end: false },
] as const;

/** A signed-in portal page: the member frame, with Home · Vouchers · Account at the bottom. */
export function PortalShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  // A new page starts at its top, not where the last one was scrolled to.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <>
      <MemberShell>
        <OfflineNote />
        {children}
        {/* Room for the tab bar, so the last line never sits under it. */}
        <div className="h-16 shrink-0" aria-hidden />
      </MemberShell>
      <nav
        aria-label="Portal"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-base-300 bg-base-100 pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-120 grid-cols-3">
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

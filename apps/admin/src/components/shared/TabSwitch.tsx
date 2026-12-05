import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import type { Icon } from 'phosphor-react';
import { cn } from '@octap/shared/utils';

export interface SwitchTab {
  /** Where the tab leads: a full path, since relative links in a splat route grow on each click. */
  to: string;
  label: string;
  /** A count beside the label, such as transfers waiting. */
  badge?: ReactNode;
  /** Current only on its own path, not under it: for a tab whose path starts the others'. */
  end?: boolean;
}

/**
 * A section's switch: a primary header with its title and icon, its tabs underneath, the current
 * one filled in. `search` carries the address's query from tab to tab.
 */
export function TabSwitch({
  title,
  icon: TitleIcon,
  tabs,
  search = '',
  vertical = false,
  className,
}: {
  title: string;
  icon: Icon;
  tabs: readonly SwitchTab[];
  search?: string;
  /** One tab per row, for a longer list in a narrow column. */
  vertical?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('ring ring-primary rounded-box overflow-hidden', className)}>
      <div className="bg-primary p-3 font-bold text-primary-content flex items-center justify-between">
        {title}
        <TitleIcon size="1.5rem" />
      </div>
      <nav
        aria-label={title}
        role="tablist"
        className={cn(
          'grid overflow-hidden bg-base-200',
          vertical ? 'grid-flow-row' : 'auto-cols-fr grid-flow-col',
        )}
      >
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={{ pathname: tab.to, search }}
            end={tab.end}
            role="tab"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-1.5 py-2 text-sm transition-colors',
                vertical ? 'justify-between px-3 py-2.5' : 'justify-center text-center',
                isActive
                  ? 'bg-primary font-semibold text-primary-content'
                  : 'opacity-70 hover:bg-base-300 hover:opacity-100',
              )
            }
          >
            {tab.label}
            {tab.badge}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

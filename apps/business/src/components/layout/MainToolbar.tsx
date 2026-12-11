import { Menu } from '@base-ui/react/menu';
import { useCurrentOrganization } from '@/app/organization/hooks/useOrganization';
import { dashboardPath } from '@/app/organization/utils';
import { List, MagnifyingGlass } from 'phosphor-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { cn } from '../../utils/cn';
import type { NavOption } from './SidePanel';
import { OrganizationMenu, PageMenu } from './ToolbarMenus';
import { t as translate } from '@octap/shared/i18n';

export type SearchResult = {
  id: string;
  title: string;
  subtitle?: string;
  type: string;
  to: string;
};

type Props = {
  nav: NavOption[];
  placeholder?: string;
  /** Hook-like search source: receives the debounced query, returns results. */
  useResults: (q: string) => { data?: SearchResult[]; isFetching: boolean };
  actions?: ReactNode;
  subtitle: string;
  /** A last breadcrumb segment, after the page, such as the chat that is open. */
  crumb?: ReactNode;
};

function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** A breadcrumb divider, as in Supabase's bar. Decorative only. */
const Slash = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn('select-none text-lg font-light text-base-content/20', className)}
  >
    /
  </span>
);

export default function MainToolbar({
  nav,
  placeholder = translate('components.mainToolbar.search2'),
  useResults,
  actions,
  subtitle,
  crumb,
}: Props) {
  const organization = useCurrentOrganization();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const debounced = useDebounced(q);
  const { data, isFetching } = useResults(debounced);
  const home = organization ? dashboardPath(organization.membership) : '/organizations';

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pageHits: SearchResult[] = q.trim()
    ? nav
        .filter((n) => !n.external && n.label.toLowerCase().includes(q.toLowerCase()))
        .map((n) => ({
          id: n.path,
          title: n.label,
          subtitle: translate('components.mainToolbar.goToPage'),
          type: 'page',
          to: n.path,
        }))
    : [];
  const results = [...pageHits, ...(data ?? [])];

  const go = (r: SearchResult) => {
    navigate(r.to);
    setOpen(false);
    setQ('');
    input.current?.blur();
  };

  return (
    <div className="shadow-xs flex h-(--size-main-toolbar) items-center gap-2 border-b border-base-300 bg-base-100 pr-4 pl-1 bg-pattern-left-corner-grid [--pattern-size:20px]">
      <Menu.Root>
        <Menu.Trigger
          className="btn btn-ghost btn-square btn-sm -ml-1 md:hidden"
          aria-label={translate('components.mainToolbar.openNavigation')}
        >
          <List size={20} />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={6} align="start" className="z-50">
            <Menu.Popup className="min-w-56 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg outline-none">
              {nav.map((n) => (
                <Menu.Item
                  key={n.path}
                  onClick={() => (n.external ? window.location.assign(n.path) : navigate(n.path))}
                  className="flex cursor-pointer items-center gap-2 rounded-field px-3 py-2 text-sm outline-none data-highlighted:bg-primary/10"
                >
                  <n.icon size={18} /> {n.label}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      <nav
        aria-label={translate('components.mainToolbar.breadcrumb')}
        className="flex min-w-0 flex-1 items-center gap-1"
      >
        <Link
          to={home}
          aria-label={translate('components.mainToolbar.octapConsoleHome')}
          className="flex shrink-0 items-center justify-center rounded-field hover:bg-base-200 w-(--size-sidebar-retract)"
        >
          <img src="/favicon.svg" className="h-10" alt="" />
        </Link>
        <Slash />
        <OrganizationMenu label={subtitle} />
        <PageBreadcrumb nav={nav} crumb={crumb} />
      </nav>

      {/* Phones get pages from the menu button instead: the bar has no room for search. */}
      <div className="relative max-sm:hidden">
        <label className="input input-sm h-9 w-56 gap-2 rounded-field lg:w-72">
          <MagnifyingGlass size={16} className="shrink-0 opacity-60" />
          <input
            ref={input}
            value={q}
            placeholder={placeholder}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              setActive(0);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, results.length - 1));
              if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
              if (e.key === 'Enter' && results[active]) go(results[active]);
              if (e.key === 'Escape') {
                setOpen(false);
                e.currentTarget.blur();
              }
            }}
            role="combobox"
            aria-label={translate('components.mainToolbar.search')}
            aria-expanded={open && !!q}
            aria-controls="global-search-results"
          />
          {isFetching ? (
            <span className="loading loading-spinner loading-xs opacity-50" />
          ) : (
            <kbd className="kbd kbd-xs shrink-0 opacity-70">
              {isMac ? '⌘ K' : translate('components.mainToolbar.ctrlK')}
            </kbd>
          )}
        </label>
        {open && q.trim().length > 0 && (
          <ul
            id="global-search-results"
            role="listbox"
            className="absolute top-full right-0 z-40 mt-1 max-h-96 w-96 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-box border border-base-300 bg-base-100 p-1 shadow-lg"
          >
            {results.length === 0 && (
              <li className="px-3 py-4 text-center text-sm opacity-60">
                {isFetching || q !== debounced
                  ? translate('components.mainToolbar.searching')
                  : translate('components.mainToolbar.noMatches')}
              </li>
            )}
            {results.map((r, i) => (
              <li key={r.type + r.id} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(r)}
                  onMouseEnter={() => setActive(i)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-field px-3 py-2 text-left',
                    i === active && 'bg-primary/10',
                  )}
                >
                  <span className="badge badge-ghost badge-sm w-16 justify-center capitalize">
                    {r.type}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{r.title}</span>
                    {r.subtitle && (
                      <span className="block truncate text-xs opacity-60">{r.subtitle}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">{actions}</div>
    </div>
  );
}

/**
 * The page segment, and the page's own segment if it has one, shown only inside an
 * organization. Below `md` they hide (the menu button lists pages).
 */
function PageBreadcrumb({ nav, crumb }: { nav: NavOption[]; crumb?: ReactNode }) {
  if (!useCurrentOrganization()) return null;
  return (
    <>
      <Slash className="max-md:hidden" />
      <span className="flex min-w-0 shrink max-md:hidden">
        <PageMenu pages={nav} />
      </span>
      {crumb && (
        <>
          <Slash className="max-md:hidden" />
          <span className="flex min-w-0 shrink max-md:hidden">{crumb}</span>
        </>
      )}
    </>
  );
}

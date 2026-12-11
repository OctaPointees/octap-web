import { Dialog } from '@base-ui/react/dialog';
import { Menu } from '@base-ui/react/menu';
import { useCurrentOrganization } from '@/app/organization/hooks/useOrganization';
import { dashboardPath } from '@/app/organization/utils';
import { ArrowElbowDownLeft, List, MagnifyingGlass, Sparkle } from 'phosphor-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { cn } from '../../utils/cn';
import type { NavOption } from './SidePanel';
import { OrganizationMenu, PageMenu } from './ToolbarMenus';
import { useTheme } from '@octap/shared/components';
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
  /** Hook-like: asks the assistant what was typed, in a new chat. Left out where there is none. */
  useAsk?: () => ((question: string) => void) | undefined;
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

/** For a toolbar without an assistant. */
const noAsk = (): ((question: string) => void) | undefined => undefined;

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
  useAsk = noAsk,
  actions,
  subtitle,
  crumb,
}: Props) {
  const organization = useCurrentOrganization();
  const navigate = useNavigate();
  const [searching, setSearching] = useState(false);
  const theme = useTheme();

  const home = organization ? dashboardPath(organization.membership) : '/organizations';

  // Ctrl K or ⌘ K opens the search from anywhere, and closes it again.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearching((now) => !now);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="shadow-xs flex h-(--size-main-toolbar) items-center gap-2 border-b border-base-300 bg-base-100/70 backdrop-blur-lg backdrop-saturate-150 pr-4 pl-1 bg-pattern-left-corner-grid [--pattern-size:20px]">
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
          className="flex shrink-0 items-center justify-center rounded-field w-(--size-sidebar-retract)"
        >
          <img
            src={theme.dark ? '/icons/logo_dark.png' : '/icons/logo_light.png'}
            className="h-8"
            alt={translate('components.mainToolbar.octapIcon')}
          />
        </Link>
        <Slash />
        <OrganizationMenu label={subtitle} />
        <PageBreadcrumb nav={nav} crumb={crumb} />
      </nav>

      {/* Phones get pages from the menu button instead: the bar has no room for search. */}
      <button
        type="button"
        aria-label={translate('components.mainToolbar.openSearch')}
        aria-haspopup="dialog"
        onClick={() => setSearching(true)}
        className="input input-sm h-9 w-56 cursor-pointer gap-2 rounded-field text-base-content/60 hover:border-base-content/30 max-sm:hidden lg:w-72"
      >
        <MagnifyingGlass size={16} className="shrink-0" aria-hidden />
        <span className="flex-1 truncate text-left">{placeholder}</span>
        <kbd className="kbd kbd-xs shrink-0 opacity-70">
          {isMac ? '⌘ K' : translate('components.mainToolbar.ctrlK')}
        </kbd>
      </button>
      <SearchPalette
        open={searching}
        onOpenChange={setSearching}
        nav={nav}
        placeholder={placeholder}
        useResults={useResults}
        useAsk={useAsk}
      />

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

/**
 * The search, as a panel in the middle of the window like most command palettes. Empty, it lists
 * the pages to jump to; typing narrows the pages and asks the search source for the rest.
 * Arrow keys move, Enter opens, Escape or the backdrop closes.
 */
function SearchPalette({
  open,
  onOpenChange,
  nav,
  placeholder,
  useResults,
  useAsk,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nav: NavOption[];
  placeholder: string;
  useResults: Props['useResults'];
  useAsk: () => ((question: string) => void) | undefined;
}) {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const debounced = useDebounced(q);
  const { data, isFetching } = useResults(debounced);
  const ask = useAsk();

  const query = q.trim().toLowerCase();
  const pageHits: SearchResult[] = nav
    .filter((n) => !n.external && n.label.toLowerCase().includes(query))
    .map((n) => ({
      id: n.path,
      title: n.label,
      subtitle: translate('components.mainToolbar.goToPage'),
      type: 'page',
      to: n.path,
    }));
  const results = [...pageHits, ...(query ? (data ?? []) : [])];

  // Last in the list once something is typed: ask the assistant it, in a new chat.
  const asking = ask && q.trim() ? results.length : -1;
  const count = results.length + (asking >= 0 ? 1 : 0);

  const go = (r: SearchResult) => {
    navigate(r.to);
    onOpenChange(false);
  };
  const choose = (index: number) => {
    if (index === asking) {
      ask?.(q.trim());
      onOpenChange(false);
    } else if (results[index]) go(results[index]);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(now) => {
        if (now) return;
        setQ('');
        setActive(0);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-(--motion-base) ease-enter data-ending-style:opacity-0 data-starting-style:opacity-0" />
        {/* High in the window rather than centred, so the list grows down without the box jumping. */}
        <Dialog.Popup
          initialFocus={input}
          className="fixed top-[15vh] left-1/2 z-50 flex max-h-[70vh] w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-box border border-base-300 bg-base-100 shadow-2xl outline-none transition-[scale,opacity] duration-(--motion-base) ease-enter data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
        >
          <Dialog.Title className="sr-only">
            {translate('components.mainToolbar.search')}
          </Dialog.Title>
          <label className="flex items-center gap-3 border-b border-base-300 px-4">
            <MagnifyingGlass size={20} className="shrink-0 opacity-60" aria-hidden />
            <input
              ref={input}
              value={q}
              placeholder={placeholder}
              onChange={(event) => {
                setQ(event.target.value);
                setActive(0);
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  setActive((a) => Math.min(a + 1, count - 1));
                }
                if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                }
                if (event.key === 'Enter') choose(active);
              }}
              role="combobox"
              aria-label={translate('components.mainToolbar.search')}
              aria-expanded
              aria-controls="global-search-results"
              aria-activedescendant={active < count ? `search-result-${active}` : undefined}
              className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none"
            />
            {isFetching && <span className="loading loading-spinner loading-xs opacity-50" />}
            <kbd className="kbd kbd-xs shrink-0 opacity-60">
              {translate('components.mainToolbar.esc')}
            </kbd>
          </label>
          <ul
            id="global-search-results"
            role="listbox"
            aria-label={
              query
                ? translate('components.mainToolbar.results')
                : translate('components.mainToolbar.pages')
            }
            className="min-h-0 flex-1 overflow-y-auto p-2"
          >
            {count === 0 && (
              <li className="px-3 py-8 text-center text-sm opacity-60">
                {isFetching || q !== debounced
                  ? translate('components.mainToolbar.searching')
                  : translate('components.mainToolbar.noMatches')}
              </li>
            )}
            {results.map((r, i) => (
              <li
                key={r.type + r.id}
                id={`search-result-${i}`}
                role="option"
                aria-selected={i === active}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => choose(i)}
                  onMouseMove={() => setActive(i)}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-3 rounded-field px-3 py-2 text-left',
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
            {asking >= 0 && (
              <li
                id={`search-result-${asking}`}
                role="option"
                aria-selected={active === asking}
                className={cn(results.length > 0 && 'mt-1 border-t border-base-300 pt-1')}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => choose(asking)}
                  onMouseMove={() => setActive(asking)}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-3 rounded-field px-3 py-2 text-left',
                    active === asking && 'bg-primary/10',
                  )}
                >
                  <span className="flex w-16 shrink-0 justify-center text-primary">
                    <Sparkle size={18} weight="fill" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {translate('components.mainToolbar.askAssistantValue', {
                        value: q.trim(),
                      })}
                    </span>
                    <span className="block truncate text-xs opacity-60">
                      {translate('components.mainToolbar.inANewChat')}
                    </span>
                  </span>
                  {active === asking && (
                    <ArrowElbowDownLeft size={14} className="shrink-0 opacity-50" aria-hidden />
                  )}
                </button>
              </li>
            )}
          </ul>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

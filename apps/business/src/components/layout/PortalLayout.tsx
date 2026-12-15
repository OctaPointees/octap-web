import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import {
  MainToolbar,
  PortalFrame,
  Slash,
  type NavOption,
  type SearchResult,
} from '@octap/shared/frame';
import { useCurrentOrganization } from '@/app/organization/hooks/useOrganization';
import { dashboardPath } from '@/app/organization/utils';
import { AccountMenu, OrganizationMenu, PageMenu } from './ToolbarMenus';
import { LanguageToggle } from '@octap/shared/language';

type Props = {
  subtitle: string;
  nav: NavOption[];
  useSearch: (q: string) => { data?: SearchResult[]; isFetching: boolean };
  searchPlaceholder?: string;
  /**
   * Hook-like: gives the search a way to ask the assistant what was typed, in a new chat, or
   * undefined while asking isn't open (before the program is live).
   */
  useAsk?: () => ((question: string) => void) | undefined;
  /** Above the sidebar's pages; told whether the sidebar is a rail. */
  sideHeader?: (retracted: boolean) => ReactNode;
  sideFooter?: ReactNode;
  /** Full-width pages such as the organization picker: no side panel, centered content. */
  hideSidebar?: boolean;
  /**
   * A page that fills the window and scrolls inside itself, such as the chat. The sidebar shrinks to
   * its rail while it is open, and goes back to how it was after.
   */
  immersive?: boolean;
  /** The assistant's button floats over the bottom-right corner: pages get room to scroll clear. */
  floatingCorner?: boolean;
  /** A last breadcrumb segment, after the page. */
  crumb?: ReactNode;
  /** The bar along the bottom of the window. */
  statusBar: ReactNode;
  /** In the top bar, before the account menu (the notification bell). */
  toolbarActions?: ReactNode;
  /** The tones of the soft wash at the top of every page; the brand's when left out. */
  glow?: { a: string; b: string; strength?: string; height?: string };
  /** A notice above every page, such as the license ending. Left out of immersive pages. */
  banner?: ReactNode;
};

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

/** The business console in the shared portal frame: organization switcher, pages and search. */
export default function PortalLayout({
  subtitle,
  nav,
  useSearch,
  searchPlaceholder,
  useAsk,
  crumb,
  toolbarActions,
  ...frame
}: Props) {
  const organization = useCurrentOrganization();
  // `/organizations/:slug/<feature>`: a new feature fades in, its own sub-pages don't.
  const feature = useLocation().pathname.split('/').slice(0, 4).join('/');
  return (
    <PortalFrame
      outlined
      {...frame}
      nav={nav}
      pageKey={feature}
      toolbar={
        <MainToolbar
          nav={nav}
          useResults={useSearch}
          placeholder={searchPlaceholder}
          useAsk={useAsk}
          home={organization ? dashboardPath(organization.membership) : '/organizations'}
          breadcrumb={
            <>
              <Slash />
              <OrganizationMenu label={subtitle} />
              <PageBreadcrumb nav={nav} crumb={crumb} />
            </>
          }
          actions={
            <>
              {toolbarActions}
              <LanguageToggle className="h-9" />
              <AccountMenu />
            </>
          }
        />
      }
    />
  );
}

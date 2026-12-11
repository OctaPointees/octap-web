import type { ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router';
import { cn } from '../../utils/cn';
import MainToolbar, { type SearchResult } from './MainToolbar';
import SidePanel, { type NavOption } from './SidePanel';
import { LanguageToggle } from '@octap/shared/language';
import { AccountMenu } from './ToolbarMenus';

type Props = {
  subtitle: string;
  nav: NavOption[];
  useSearch: (q: string) => { data?: SearchResult[]; isFetching: boolean };
  searchPlaceholder?: string;
  /** Hook-like: gives the search a way to ask the assistant what was typed, in a new chat. */
  useAsk?: () => (question: string) => void;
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

export default function PortalLayout({
  subtitle,
  nav,
  useSearch,
  searchPlaceholder,
  useAsk,
  sideHeader,
  sideFooter,
  hideSidebar = false,
  immersive = false,
  crumb,
  statusBar,
  toolbarActions,
  banner,
  glow,
}: Props) {
  // `/organizations/:slug/<feature>`: a new feature fades in, its own sub-pages don't.
  const feature = useLocation().pathname.split('/').slice(0, 4).join('/');

  return (
    <div className="flex min-h-dvh flex-col bg-base-200">
      <header className="sticky top-0 z-30 select-none">
        <MainToolbar
          nav={nav}
          useResults={useSearch}
          subtitle={subtitle}
          placeholder={searchPlaceholder}
          useAsk={useAsk}
          crumb={crumb}
          actions={
            <>
              {toolbarActions}
              <LanguageToggle />
              <AccountMenu />
            </>
          }
        />
      </header>

      <div className="flex flex-1 min-h-0">
        {!hideSidebar && (
          <SidePanel
            options={nav}
            header={sideHeader}
            footer={sideFooter}
            autoRetract={immersive}
            className="sticky top-(--size-main-toolbar) h-[calc(100dvh-var(--size-main-toolbar)-var(--size-status-bar))]"
          />
        )}

        <main
          className={cn('min-w-0 flex-1 bg-pattern-top-glow', {
            'p-4': !immersive,
            'md:pl-6': !immersive && !hideSidebar,
            'h-[calc(100dvh-var(--size-main-toolbar)-var(--size-status-bar))]': immersive,
          })}
          style={
            glow &&
            ({
              '--glow-a': glow.a,
              '--glow-b': glow.b,
              '--glow-strength': glow.strength,
              '--glow-height': glow.height,
            } as React.CSSProperties)
          }
        >
          <div
            key={feature}
            className={cn('animate-page-in', {
              'mx-auto flex max-w-(--size-article) flex-col gap-4': !immersive,
              'h-full': immersive,
            })}
          >
            {!immersive && banner}
            <Outlet />
          </div>
        </main>
      </div>

      {statusBar}
    </div>
  );
}

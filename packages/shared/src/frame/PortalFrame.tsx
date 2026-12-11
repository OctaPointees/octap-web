import type { CSSProperties, ReactNode } from 'react';
import { Outlet } from 'react-router';
import { cn } from '../utils';
import SidePanel, { type NavOption } from './SidePanel';
import { HeadingProvider } from './PageHeading';

type Props = {
  /** The bar along the top, usually `MainToolbar`. */
  toolbar: ReactNode;
  nav: NavOption[];
  /** Above the sidebar's pages; told whether the sidebar is a rail. */
  sideHeader?: (retracted: boolean) => ReactNode;
  sideFooter?: ReactNode;
  /** Full-width pages such as an organization picker: no sidebar. */
  hideSidebar?: boolean;
  /**
   * A page that fills the window and scrolls inside itself, such as a chat. The sidebar shrinks to
   * its rail while it is open, and goes back to how it was after.
   */
  immersive?: boolean;
  /** The bar along the bottom of the window. */
  statusBar: ReactNode;
  /** The tones of the soft wash at the top of every page; the brand's when left out. */
  glow?: { a: string; b: string; strength?: string; height?: string };
  /** A notice above every page. Left out of immersive pages. */
  banner?: ReactNode;
  /** Changes when the page should fade in again, such as a new area of the portal. */
  pageKey?: string;
  /** The page; the matched child route when left out. */
  children?: ReactNode;
};

/**
 * The frame every portal shares: a toolbar on top, a sidebar of pages, the page in the middle at
 * a readable width, and a status bar along the bottom. The window scrolls, not the page.
 */
export default function PortalFrame({
  toolbar,
  nav,
  sideHeader,
  sideFooter,
  hideSidebar = false,
  immersive = false,
  statusBar,
  glow,
  banner,
  pageKey,
  children,
}: Props) {
  return (
    <HeadingProvider>
      <div className="flex min-h-dvh flex-col bg-base-200">
        <header className="sticky top-0 z-30 select-none">{toolbar}</header>

        <div className="flex min-h-0 flex-1">
          {!hideSidebar && (
            <SidePanel
              options={nav}
              header={sideHeader}
              footer={sideFooter}
              autoRetract={immersive}
              className="sticky top-(--size-main-toolbar) h-[calc(100dvh-var(--size-main-toolbar)-var(--size-status-bar))]"
            />
          )}

          {/* The sheet's rounded corner stays put under the toolbar while the window scrolls. */}
          {!hideSidebar && (
            <div aria-hidden className="sticky top-(--size-main-toolbar) z-20 h-0 w-0">
              <div className="frame-corner absolute top-0 left-0" />
            </div>
          )}
          <main
            className={cn('min-w-0 flex-1 bg-base-100 bg-pattern-top-glow', {
              'rounded-tl-frame': !hideSidebar,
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
              } as CSSProperties)
            }
          >
            <div
              key={pageKey}
              className={cn('animate-page-in', {
                'mx-auto flex max-w-(--size-article) flex-col gap-4': !immersive,
                'h-full': immersive,
              })}
            >
              {!immersive && banner}
              {children ?? <Outlet />}
            </div>
          </main>
        </div>

        {statusBar}
      </div>
    </HeadingProvider>
  );
}

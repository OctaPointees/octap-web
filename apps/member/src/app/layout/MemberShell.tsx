import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Moon, Sun } from 'phosphor-react';
import { useTheme } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { t } from '@octap/shared/i18n';
import { LanguageToggle } from '@octap/shared/language';

/**
 * The member app's frame: a full-width top bar (OctaP, the portal's navigation when signed in, the
 * light/dark switch) over a page laid out like the consoles' own pages: a centred container that
 * uses the width a desktop has and narrows down to a phone.
 */
export function MemberShell({
  children,
  nav,
  width = 'wide',
}: {
  children: ReactNode;
  /** The portal's links, shown in the bar from tablet width up. */
  nav?: ReactNode;
  /**
   * `wide` for the portal; `receipt` keeps a receipt at a readable width inside the full page;
   * `narrow` for a single form or message, such as signing in.
   */
  width?: 'wide' | 'receipt' | 'narrow';
}) {
  const { dark, toggle } = useTheme();
  return (
    <div className="flex min-h-dvh flex-col bg-base-200">
      <header className="sticky top-0 z-30 border-b border-base-300 bg-base-100">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2 rounded-field outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <img src="/favicon.svg" className="size-8" alt="" />
            <span className="font-semibold tracking-tight">OctaP</span>
          </Link>
          {nav}
          <LanguageToggle className="ml-auto" />
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square size-11"
            onClick={toggle}
            aria-label={
              dark ? t('layout.memberShell.useLightTheme') : t('layout.memberShell.useDarkTheme')
            }
          >
            {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
          </button>
        </div>
      </header>
      <main
        className={cn(
          'mx-auto flex w-full flex-1 animate-page-in flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8',
          { wide: 'max-w-6xl', receipt: 'max-w-5xl', narrow: 'max-w-xl' }[width],
        )}
      >
        {children}
      </main>
    </div>
  );
}

/** A card on the page: the receipt's and the portal's sections sit in these. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        'flex flex-col gap-4 rounded-box border border-base-300 bg-base-100 p-4 sm:p-6',
        className,
      )}
    >
      {children}
    </section>
  );
}

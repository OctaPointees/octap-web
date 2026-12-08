import type { ReactNode } from 'react';
import { Moon, Sun } from 'phosphor-react';
import { useTheme } from '@octap/shared/components';

/**
 * The member app's frame: one phone-width column, centred on larger screens, with OctaP's name
 * and the light/dark switch.
 */
export function MemberShell({ children }: { children: ReactNode }) {
  const { dark, toggle } = useTheme();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-120 flex-col gap-5 px-4 py-5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold tracking-tight text-base-content/70">OctaP</span>
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-square size-11"
          onClick={toggle}
          aria-label={dark ? 'Use light theme' : 'Use dark theme'}
        >
          {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
        </button>
      </div>
      <main className="flex flex-1 flex-col gap-5">{children}</main>
    </div>
  );
}

/** A card on the page: the receipt's sections sit in these. */
export function Card({ children }: { children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-box border border-base-300 bg-base-100 p-4">
      {children}
    </section>
  );
}

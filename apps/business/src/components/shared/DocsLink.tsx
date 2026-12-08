import type { ReactNode } from 'react';
import { ArrowSquareOut, BookOpen } from 'phosphor-react';

/** A link to a page of the public docs, opened in a new tab. Sits beside a page's actions. */
export function DocsLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm gap-1.5">
      <BookOpen size={16} aria-hidden />
      {children}
      <ArrowSquareOut size={12} className="opacity-50" aria-hidden />
    </a>
  );
}

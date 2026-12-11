import type { ReactNode } from 'react';
import { cn } from '@octap/shared/utils';

/** One card of the partner overview: a title with its badges, a line under it, and a corner. */
export function OverviewCard({
  title,
  badges,
  subtitle,
  aside,
  className,
  children,
}: {
  title: ReactNode;
  badges?: ReactNode;
  subtitle?: ReactNode;
  /** The header's right side: a date range, a button. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-4',
        className,
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold">{title}</h2>
            {badges}
          </div>
          {subtitle && <p className="mt-0.5 text-sm text-base-content/60">{subtitle}</p>}
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** A figure in a card: its label, the number, and a note under it. */
export function OverviewFigure({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-base-content/60">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold tabular-nums">{value}</dd>
      {note && <dd className="mt-0.5 text-xs text-base-content/60">{note}</dd>}
    </div>
  );
}

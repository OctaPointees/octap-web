import type { ReactNode } from 'react';
import { Table } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';

/**
 * A table in a bordered card, with the shared Table's header (and its sort and filter menus), and
 * an optional footer band for the pager. The header row stays in view while the window scrolls,
 * under the toolbar and the page's filter bar. Columns align their own content: wrap a header or a
 * cell in `Right` for figures.
 */
export function TableCard<TData>({
  footer,
  ...table
}: Parameters<typeof Table<TData>>[0] & { footer?: ReactNode }) {
  return (
    // `overflow-clip`, not `hidden`: it rounds the corners without becoming a scroll box, which
    // would hold the header's stickiness to the card instead of the window.
    <div className="min-w-0 overflow-clip rounded-box border border-base-300 bg-base-100">
      <Table
        {...table}
        className={cn(
          // The Table's own wrapper scrolls sideways; here the window scrolls, so the header can stick.
          'overflow-visible rounded-none border-0 [&_tbody_td]:py-2.5 [&_th_button>span]:flex-1 [&_thead_th]:py-2 [&_tr]:bg-base-100',
          // Under the toolbar and the filter bar (its height comes from `StickyBar`).
          '[&_thead]:top-[calc(var(--size-main-toolbar)+var(--size-filter-bar,0px))]',
          table.className,
        )}
      />
      {footer && <div className="border-t border-base-300 bg-base-200/60 px-4 py-2">{footer}</div>}
    </div>
  );
}

/** Aligned right, for a column of figures and its header. */
export function Right({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('block text-right tabular-nums', className)}>{children}</span>;
}

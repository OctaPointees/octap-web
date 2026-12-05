import type { ReactNode } from 'react';
import { Table } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';

/**
 * A table in a bordered card: a grey header row, roomy rows, and an optional footer band for the
 * pager. Columns align their own content: wrap a header or a cell in `Right` for figures.
 */
export function TableCard<TData>({
  footer,
  ...table
}: Parameters<typeof Table<TData>>[0] & { footer?: ReactNode }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-box border border-base-300 bg-base-100">
      <Table
        {...table}
        className={cn(
          'rounded-none border-0 [&_tbody_td]:py-3.5 [&_th_button>span]:flex-1 [&_thead_th]:py-3 [&_thead_th]:font-medium [&_thead_tr]:bg-base-200 [&_thead_tr]:text-base-content/70 [&_tr]:bg-base-100',
          table.className,
        )}
      />
      {footer && (
        <div className="border-t border-base-300 bg-base-200/60 px-6 py-2.5">{footer}</div>
      )}
    </div>
  );
}

/** Aligned right, for a column of figures and its header. */
export function Right({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('block text-right tabular-nums', className)}>{children}</span>;
}

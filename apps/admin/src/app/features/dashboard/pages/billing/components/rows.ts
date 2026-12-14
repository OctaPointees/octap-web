import type { ComponentProps } from 'react';

/**
 * Table row props that open the row's detail by click or Enter. Enter counts on the row itself
 * only: on a button or link inside it, that control does its own thing.
 */
export function openRow(open: () => void): ComponentProps<'tr'> {
  return {
    className: 'cursor-pointer hover:bg-base-200',
    tabIndex: 0,
    onClick: open,
    onKeyDown: (event) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'Enter') open();
    },
  };
}

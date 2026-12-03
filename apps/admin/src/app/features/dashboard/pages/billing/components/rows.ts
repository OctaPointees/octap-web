import type { ComponentProps } from 'react';

/** Table row props that open the row's detail by click or Enter. */
export function openRow(open: () => void): ComponentProps<'tr'> {
  return {
    className: 'cursor-pointer hover:bg-base-200',
    tabIndex: 0,
    onClick: open,
    onKeyDown: (event) => {
      if (event.key === 'Enter') open();
    },
  };
}

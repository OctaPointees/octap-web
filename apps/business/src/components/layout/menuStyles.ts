/** Classes shared by the top bar's menus and the other menus that look like them. */

export const popup =
  'min-w-60 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg outline-none';
export const item =
  'flex cursor-pointer items-center gap-2 rounded-field px-3 py-2 text-sm outline-none data-highlighted:bg-primary/10 data-disabled:cursor-default data-disabled:opacity-50';
export const separator = 'my-1 h-px bg-base-300';
/** A breadcrumb segment in the top bar: flat until hovered, like the rest of the bar. */
export const segment =
  'flex h-8 min-w-0 shrink items-center gap-2 rounded-field px-2 text-sm font-medium outline-none hover:bg-base-200 focus-visible:ring-2 focus-visible:ring-primary data-popup-open:bg-base-200';

import {
  cloneElement,
  type ComponentProps,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { ContextMenu } from '@base-ui/react/context-menu';
import { Menu } from '@base-ui/react/menu';
import { DotsThreeVertical, type Icon } from 'phosphor-react';
import { cn } from '../utils';

/** Something that can be done to an item, offered in its menus. */
export interface MenuAction {
  id: string;
  label: string;
  icon?: Icon;
  /** A text colour for the item, such as `text-error` for one that can't be undone. */
  tone?: string;
  disabled?: boolean;
  /**
   * Items of a group sit together, in the order the groups first appear, with a line around a
   * group of several. Items without one form a group of their own.
   */
  group?: string;
  onSelect: () => void;
}

// A roomy white card with a soft shadow; rows highlight across the card, groups split by inset lines.
const popup =
  'min-w-60 rounded-box border border-base-300/70 bg-base-100 py-1.5 shadow-xl outline-none origin-(--transform-origin) transition-[scale,opacity] duration-(--motion-fast) ease-enter data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:opacity-0';
const item =
  'mx-1.5 flex cursor-pointer items-center gap-3 rounded-field px-3 py-2.5 text-sm font-medium outline-none transition-colors data-disabled:cursor-not-allowed data-disabled:opacity-40 data-highlighted:bg-base-200';
const separator = 'mx-4 my-1.5 h-px bg-base-300';

/**
 * The items, the same in the "more" button's menu and the right-click menu: Base UI's context menu
 * uses the menu's own items.
 */
function Items({ actions }: { actions: MenuAction[] }) {
  const groups = new Map<string, MenuAction[]>();
  for (const action of actions) {
    const key = action.group ?? `_${action.id}`;
    groups.set(key, [...(groups.get(key) ?? []), action]);
  }
  const list = [...groups.values()];
  return list.map((group, index) => (
    <Menu.Group key={group[0].id}>
      {/* A line sets off a group of several; single items in a row need none between them. */}
      {index > 0 && (group.length > 1 || list[index - 1].length > 1) && (
        <Menu.Separator className={separator} />
      )}
      {group.map(({ id, label, icon: ItemIcon, tone, disabled, onSelect }) => (
        <Menu.Item
          key={id}
          disabled={disabled}
          className={cn(item, tone)}
          onClick={(event) => {
            // The menu is portalled, but React still passes its clicks up to the row it came from.
            event.stopPropagation();
            onSelect();
          }}
        >
          {ItemIcon && (
            // A coloured item's icon takes its colour; the others' are a shade lighter than the text.
            <ItemIcon size={18} className={cn('shrink-0', { 'opacity-70': !tone })} aria-hidden />
          )}
          {label}
        </Menu.Item>
      ))}
    </Menu.Group>
  ));
}

/** A "more" button (⋯) opening the item's actions. */
export function MoreMenu({
  actions,
  label,
  className,
}: {
  actions: MenuAction[];
  /** Names the button for screen readers, such as "Actions for Year-end voucher". */
  label: string;
  className?: string;
}) {
  if (!actions.length) return null;
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={label}
        onClick={(event) => event.stopPropagation()}
        className={cn('btn btn-ghost btn-sm btn-square', className)}
      >
        <DotsThreeVertical size={18} weight="bold" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={4} align="end" className="z-50">
          <Menu.Popup className={popup}>
            <Items actions={actions} />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/**
 * Right-clicking (or long-pressing) what it renders opens the item's actions at the pointer. Links,
 * fields and selected text keep the browser's own menu, for opening in a new tab or copying.
 * Without actions it renders as it would anyway.
 */
export function ContextMenuArea({
  actions,
  render,
  children,
  ...props
}: {
  actions: MenuAction[];
  /** What it renders as, such as a table row: `<tr />`. A `div` otherwise. */
  render?: ReactElement;
  children: ReactNode;
} & Omit<ComponentProps<'div'>, 'children'>) {
  if (!actions.length) {
    return render ? cloneElement(render, props, children) : <div {...props}>{children}</div>;
  }
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        render={render}
        {...(props as ComponentProps<typeof ContextMenu.Trigger>)}
        onContextMenu={(event: MouseEvent & { preventBaseUIHandler?: () => void }) => {
          // A caller's own handler (from `rowProps`) still runs.
          (props.onContextMenu as ((event: MouseEvent) => void) | undefined)?.(event);
          const target = event.target as Element;
          const selected = !!window.getSelection()?.toString();
          if (selected || target.closest('a, button, input, textarea, select')) {
            event.preventBaseUIHandler?.();
          }
        }}
      >
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner className="z-50">
          <ContextMenu.Popup className={popup}>
            <Items actions={actions} />
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

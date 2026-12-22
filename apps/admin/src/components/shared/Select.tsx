import { useId, type ReactNode } from 'react';
import { Menu } from '@base-ui/react';
import { cn } from '@octap/shared/utils';
import { CaretDown, Check } from 'phosphor-react';
import { t } from '@octap/shared/i18n';

export interface SelectOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

/**
 * A dropdown to pick one option, built on Base UI's Menu: a field-styled trigger showing the
 * chosen label, and a list of radio items as wide as the trigger.
 */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  labelHidden = false,
  placeholder = t('components.select.choose'),
  disabled,
  className,
  filterDefault,
}: {
  /** Shown above the trigger, and its accessible name. */
  label: string;
  /** Keep the label for screen readers only, when the options speak for themselves. */
  labelHidden?: boolean;
  value: T | null;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /**
   * For a filter: the value that filters nothing, such as `''` for "Every tier". At it, the box
   * reads faint; on any other value it is marked, so a page shows at a glance which filters are on.
   */
  filterDefault?: T;
}) {
  const labelId = useId();
  const chosen = options.find((option) => option.value === value);

  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <span id={labelId} className={cn('text-xs font-medium opacity-70', labelHidden && 'sr-only')}>
        {label}
      </span>
      <Menu.Root>
        <Menu.Trigger
          aria-labelledby={labelId}
          disabled={disabled}
          className={cn(
            'input input-sm w-full cursor-pointer justify-between gap-2 text-left disabled:cursor-not-allowed data-popup-open:border-primary',
            filterDefault !== undefined &&
              (value === filterDefault
                ? 'text-base-content/60'
                : 'border-primary/70 bg-primary/5 font-medium'),
          )}
        >
          <span className={cn('min-w-0 flex-1 truncate', !chosen && 'opacity-50')}>
            {chosen?.label ?? placeholder}
          </span>
          <CaretDown size={14} weight="bold" aria-hidden className="shrink-0 opacity-60" />
        </Menu.Trigger>

        <Menu.Portal>
          <Menu.Positioner sideOffset={4} align="start" className="z-50">
            <Menu.Popup className="flex max-h-(--available-height) w-(--anchor-width) min-w-40 flex-col overflow-y-auto rounded-box border border-base-300 bg-base-100 p-1 shadow-lg outline-none">
              <Menu.RadioGroup
                value={value}
                // Every item's value is one of `options`, all of type T.
                onValueChange={(next: T) => onChange(next)}
              >
                {options.map((option) => (
                  <Menu.RadioItem
                    key={option.value}
                    value={option.value}
                    disabled={option.disabled}
                    // Radio items keep the menu open by default; a select closes once picked.
                    closeOnClick
                    className="flex cursor-pointer items-center gap-2 rounded-field px-3 py-1.5 text-sm outline-none select-none data-checked:font-semibold data-checked:text-primary data-disabled:cursor-not-allowed data-disabled:opacity-40 data-highlighted:bg-base-200"
                  >
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    <Menu.RadioItemIndicator>
                      <Check size={14} weight="bold" aria-hidden />
                    </Menu.RadioItemIndicator>
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  );
}

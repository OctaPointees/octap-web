import type { ReactNode } from 'react';
import { Combobox } from '@base-ui/react/combobox';
import { Select as BaseSelect } from '@base-ui/react/select';
import { CaretDown } from 'phosphor-react';
import { t } from '../i18n';
import { cn } from '../utils';

/** One choice: what it reads as, and an optional note on its right, such as a count. */
export interface SelectOption<V extends string = string> {
  value: V;
  label: ReactNode;
  hint?: ReactNode;
  /** What the search matches, when `label` isn't plain text. */
  text?: string;
  disabled?: boolean;
}

/** From this many choices on, typing in the box narrows them. */
const SEARCH_FROM = 6;

// The same card and rows as the action menus, so every popup in the app reads alike. As wide as
// its longest choice, and never narrower than its box.
// At most 20rem tall, or less if the page has less room: a long list scrolls inside it.
const popup =
  'max-h-[min(var(--available-height),20rem)] w-max max-w-(--available-width) min-w-(--anchor-width) overflow-y-auto rounded-box border border-base-300/70 bg-base-100 py-1.5 shadow-xl outline-none origin-(--transform-origin) transition-[scale,opacity] duration-(--motion-fast) ease-enter data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:opacity-0';
// Hovered or keyboard-highlighted: a light brand tint. Selected: filled with the brand colour.
const item =
  'mx-1.5 flex cursor-pointer items-center gap-3 rounded-field px-3 py-2 text-sm outline-none transition-colors select-none data-disabled:cursor-not-allowed data-disabled:opacity-40 data-highlighted:not-data-selected:bg-primary/10 data-selected:bg-primary data-selected:font-medium data-selected:text-primary-content';

type Size = 'xs' | 'sm' | 'md';

const trigger = (size: Size, className?: string) =>
  cn(
    'input cursor-pointer justify-between gap-2 text-left data-disabled:cursor-not-allowed data-popup-open:border-primary',
    { 'input-xs': size === 'xs', 'input-sm': size === 'sm' },
    className,
  );

/** A row's insides: its label and its note. The selected row is filled, so needs no tick. */
function Row({ option }: { option: SelectOption }) {
  return (
    <>
      <span className="min-w-0 flex-1 truncate">{option.label}</span>
      {option.hint != null && (
        <span className="shrink-0 text-xs tabular-nums opacity-60">{option.hint}</span>
      )}
    </>
  );
}

/**
 * A dropdown that looks like the app's text boxes and opens the app's own popup: Base UI's select,
 * with its keyboard and screen reader support. `label` names it when no visible label does. With
 * more than five choices its box takes typing to narrow them (Base UI's combobox).
 */
export function Select<V extends string>({
  value,
  onValueChange,
  options,
  label,
  placeholder,
  size = 'md',
  disabled,
  required,
  name,
  className: ownClassName,
  filterDefault,
}: {
  value: V;
  onValueChange: (value: V) => void;
  options: readonly SelectOption<V>[];
  /** Names it for screen readers, such as "Event". */
  label: string;
  placeholder?: ReactNode;
  /** `sm` sits beside small buttons and tab bars; `md` beside text boxes. */
  size?: Size;
  disabled?: boolean;
  /** For a form: the choice must be made, and is sent under `name`. */
  required?: boolean;
  name?: string;
  className?: string;
  /**
   * For a filter: the value that filters nothing, such as `''` for "Every status". At it, the box
   * reads faint; on any other value it is marked, so a page shows at a glance which filters are on.
   */
  filterDefault?: V;
}) {
  // After the caller's classes, so a filter's look wins over its usual `font-normal`.
  const className = cn(
    ownClassName,
    filterDefault !== undefined &&
      (value === filterDefault
        ? 'text-base-content/60'
        : 'border-primary/70 bg-primary/5 font-medium text-base-content'),
  );
  const labelOf = (current: V | null) =>
    options.find((option) => option.value === current)?.label ?? placeholder;
  if (options.length >= SEARCH_FROM)
    return (
      <SearchableSelect
        value={value}
        onValueChange={onValueChange}
        options={options}
        label={label}
        placeholder={placeholder}
        size={size}
        disabled={disabled}
        required={required}
        name={name}
        className={className}
      />
    );
  return (
    <BaseSelect.Root
      value={value}
      onValueChange={(next) => next !== null && onValueChange(next as V)}
      disabled={disabled}
      required={required}
      name={name}
    >
      <BaseSelect.Trigger aria-label={label} className={trigger(size, className)}>
        <BaseSelect.Value className="min-w-0 truncate">{labelOf}</BaseSelect.Value>
        <BaseSelect.Icon className="flex shrink-0 opacity-60">
          <CaretDown size={14} aria-hidden />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          sideOffset={4}
          align="start"
          alignItemWithTrigger={false}
          className="z-50"
        >
          <BaseSelect.Popup className={popup}>
            <BaseSelect.List>
              {options.map((option) => (
                <BaseSelect.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className={item}
                >
                  <Row option={option} />
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}

/** The same dropdown, for a long list: its box is a search field that narrows the choices. */
function SearchableSelect<V extends string>({
  value,
  onValueChange,
  options,
  label,
  placeholder,
  size,
  disabled,
  required,
  name,
  className,
}: {
  value: V;
  onValueChange: (value: V) => void;
  options: readonly SelectOption<V>[];
  label: string;
  placeholder?: ReactNode;
  size: Size;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  className?: string;
}) {
  const byValue = new Map(options.map((option) => [option.value, option]));
  const textOf = (option: SelectOption<V> | undefined) =>
    option?.text ?? (typeof option?.label === 'string' ? option.label : (option?.value ?? ''));
  return (
    <Combobox.Root
      items={options.map((option) => option.value)}
      itemToStringLabel={(item: V) => textOf(byValue.get(item))}
      value={value}
      onValueChange={(next: V | null) => next !== null && onValueChange(next)}
      disabled={disabled}
      required={required}
      name={name}
    >
      {/* The box itself takes the search: it shows the choice, and typing narrows the list. */}
      <Combobox.InputGroup className={cn(trigger(size, className), 'cursor-text')}>
        <Combobox.Input
          // The empty choice's own words ("Choose a level") when it has them, as a plain select shows.
          placeholder={
            typeof placeholder === 'string' ? placeholder : t('components.select.search')
          }
          aria-label={label}
          className="min-w-0 grow truncate"
        />
        <Combobox.Trigger
          aria-label={t('components.select.showChoices', { label })}
          className="flex shrink-0 cursor-pointer opacity-60"
        >
          <CaretDown size={14} aria-hidden />
        </Combobox.Trigger>
      </Combobox.InputGroup>
      <Combobox.Portal>
        {/* Lined up with the box's left edge, or its right when there's no room. */}
        <Combobox.Positioner sideOffset={4} align="start" className="z-50">
          {/* A fixed 20rem cap, not the room left below: one that won't fit there opens upwards. */}
          <Combobox.Popup className={cn(popup, 'max-h-80')}>
            {/* Every choice, unseen and flat: keeps the popup as wide as the longest one while
                typing hides it from the list. */}
            <div aria-hidden className="invisible h-0 overflow-hidden">
              {options.map((option) => (
                <div key={option.value} className={item}>
                  <Row option={option} />
                </div>
              ))}
            </div>
            <Combobox.Empty className="px-4 py-3 text-sm opacity-60 empty:hidden">
              {t('components.select.noMatches')}
            </Combobox.Empty>
            <Combobox.List>
              {(choice: V) => {
                const option = byValue.get(choice)!;
                return (
                  <Combobox.Item
                    key={choice}
                    value={choice}
                    disabled={option.disabled}
                    className={item}
                  >
                    <Row option={option} />
                  </Combobox.Item>
                );
              }}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

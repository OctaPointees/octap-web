import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CaretDown, Funnel, X } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { numberFormat, t } from '@octap/shared/i18n';

/** An active filter, shown as a chip on the bar. */
export interface FilterChip {
  id: string;
  label: string;
  /** Takes just this filter off. Left out for one that can't go (a required organization). */
  onRemove?: () => void;
}

/* ------------------------------------------------------------------- Panel */

/** The panel's columns, divided by lines; stacked on small screens. */
export function FilterColumns({
  children,
  className = 'md:grid-cols-3',
}: {
  children: ReactNode;
  /** The column template from `md` up, such as `md:grid-cols-[1fr_1fr_1.5fr]`. */
  className?: string;
}) {
  return (
    <div className={cn('grid divide-base-300 max-md:divide-y md:divide-x', className)}>
      {children}
    </div>
  );
}

/** Several filter groups in one column, one under the other. */
export function FilterStack({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-col divide-y divide-base-300">{children}</div>;
}

export function FilterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5 px-4 py-3">
      <legend className="float-left mb-1 w-full text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

/** A choice with its count. A checkbox for several at once, a radio where only one applies. */
export function FilterCheck({
  label,
  count,
  checked,
  onChange,
  radio,
  name,
}: {
  label: ReactNode;
  count?: number | string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  radio?: boolean;
  /** Groups radios, so arrow keys move between them. */
  name?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm">
      <input
        type={radio ? 'radio' : 'checkbox'}
        name={name}
        className={radio ? 'radio radio-primary radio-sm' : 'checkbox checkbox-primary checkbox-sm'}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && (
        <span className="text-xs tabular-nums opacity-50">
          {typeof count === 'number' ? numberFormat().format(count) : count}
        </span>
      )}
    </label>
  );
}

/** One of a list of options, as radios. */
export function FilterRadios<T extends string>({
  options,
  value,
  onChange,
  count,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  count?: (value: T) => number | string | undefined;
}) {
  const name = useId();
  return options.map((option) => (
    <FilterCheck
      key={option.value}
      radio
      name={name}
      label={option.label}
      count={count?.(option.value)}
      checked={value === option.value}
      onChange={() => onChange(option.value)}
    />
  ));
}

/* --------------------------------------------------------------------- Bar */

function Chip({ chip }: { chip: FilterChip }) {
  return (
    <span className="badge badge-soft badge-primary h-7 shrink-0 gap-1 pr-1 whitespace-nowrap">
      {chip.label}
      {chip.onRemove ? (
        <button
          type="button"
          aria-label={t('components.filterDrawer.removeFilterLabel', {
            label: chip.label,
          })}
          className="flex size-5 cursor-pointer items-center justify-center rounded-full hover:bg-primary/15"
          onClick={chip.onRemove}
        >
          <X size={12} weight="bold" aria-hidden />
        </button>
      ) : (
        <span className="pr-1" />
      )}
    </span>
  );
}

/** Pixels between the bar's parts, and room for the "+N" badge. */
const BAR_GAP = 8;
const MORE_WIDTH = 40;
/** From this width the open panel pushes the page down instead of floating over it (`lg`). */
const INLINE_FROM = '(min-width: 64rem)';

/**
 * The filter bar from the business console's voucher list, for any admin page. Collapsed it is a
 * bar of the active filters as chips, "+N" for those that don't fit, and Clear beside it. Opened,
 * the bar becomes the tab of a panel holding every filter, laid out in `FilterColumns`.
 */
export function FilterDrawer({
  chips,
  onClear,
  end,
  children,
}: {
  chips: FilterChip[];
  /** Takes every removable filter off; disabled while none is on. */
  onClear: () => void;
  /** At the far right of the bar's row, such as a search box or Reload. */
  end?: ReactNode;
  /** The panel: `FilterColumns` of `FilterColumn`s. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const clear = useRef<HTMLButtonElement>(null);
  const trailing = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const chipKey = chips.map((chip) => chip.label).join('|');
  const [fit, setFit] = useState(chips.length);
  const [width, setWidth] = useState<number | null>(null);
  const shownChips = chips.slice(0, fit);
  const hidden = chips.length - shownChips.length;
  const removable = chips.some((chip) => chip.onRemove);

  // How many chips fit beside Clear, measured from an invisible copy of every chip.
  useLayoutEffect(() => {
    const bar = row.current;
    const copies = measure.current;
    if (!bar || !copies) return;
    const update = () => {
      const fixed = Array.from(copies.querySelectorAll<HTMLElement>('[data-fixed]')).reduce(
        (sum, element) => sum + element.offsetWidth + BAR_GAP,
        24,
      );
      const room =
        bar.clientWidth -
        (clear.current?.offsetWidth ?? 0) -
        (trailing.current ? trailing.current.offsetWidth + BAR_GAP : 0) -
        BAR_GAP -
        fixed;
      const widths = Array.from(copies.querySelectorAll<HTMLElement>('[data-chip]')).map(
        (element) => element.offsetWidth + BAR_GAP,
      );
      let used = 0;
      let count = 0;
      for (const [index, chipWidth] of widths.entries()) {
        const more = index < widths.length - 1 ? MORE_WIDTH : 0;
        if (used + chipWidth + more > room) break;
        used += chipWidth;
        count += 1;
      }
      setFit(count);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [chipKey]);

  // The bar's width follows its content, so it can animate between sizes.
  useLayoutEffect(() => {
    const element = content.current;
    if (!element) return;
    const update = () => setWidth(element.offsetWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Escape closes it. Where it floats over the page, a press outside does too, like a menu. A
  // date's calendar and a select's list render outside the panel but belong to it.
  useEffect(() => {
    if (!open) return;
    const inside = (target: EventTarget | null) =>
      target instanceof Element &&
      !!target.closest('[data-date-popup], [role="menu"], [role="listbox"], [role="dialog"]');
    const onKey = (event: KeyboardEvent) =>
      event.key === 'Escape' && !document.querySelector('[data-date-popup]') && setOpen(false);
    const onPress = (event: PointerEvent) =>
      !window.matchMedia(INLINE_FROM).matches &&
      wrap.current &&
      !wrap.current.contains(event.target as Node) &&
      !inside(event.target) &&
      setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPress);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPress);
    };
  }, [open]);

  const label = (
    <span data-fixed className="flex shrink-0 items-center gap-1.5 text-sm font-medium">
      <Funnel size={16} aria-hidden />
      {t('components.filterDrawer.filter')}
    </span>
  );

  return (
    <div ref={wrap} className="relative min-w-0">
      <div ref={row} className="relative flex items-start gap-2">
        {/* Invisible copies, only for measuring which chips fit. */}
        <div
          ref={measure}
          aria-hidden
          className="pointer-events-none invisible absolute top-0 left-0 flex w-max items-center gap-2"
        >
          {label}
          <span data-fixed className="size-6" />
          {chips.map((chip) => (
            <span key={chip.id} data-chip>
              <Chip chip={{ ...chip, onRemove: chip.onRemove && (() => {}) }} />
            </span>
          ))}
        </div>

        <div
          className={cn(
            'relative z-20 h-11 shrink-0 rounded-box border border-base-300 bg-base-100 motion-safe:transition-[width,border-radius] motion-safe:duration-(--motion-base) motion-safe:ease-out',
            open && 'rounded-b-none border-b-transparent',
          )}
          style={width === null ? undefined : { width: width + 2 }}
        >
          <div ref={content} className="flex h-full w-max items-center gap-2 pr-1.5 pl-3">
            {label}
            {shownChips.map((chip) => (
              <Chip key={chip.id} chip={chip} />
            ))}
            {hidden > 0 && (
              <button
                type="button"
                className="badge badge-outline h-7 shrink-0 cursor-pointer tabular-nums"
                aria-label={t('components.filterDrawer.hiddenMoreFilters', {
                  hidden: hidden,
                })}
                onClick={() => setOpen(true)}
              >
                +{hidden}
              </button>
            )}
            {!chips.length && (
              <span className="text-sm opacity-50">{t('components.filterDrawer.none')}</span>
            )}
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              aria-label={
                open
                  ? t('components.filterDrawer.hideFilters')
                  : t('components.filterDrawer.showFilters')
              }
              className="btn btn-ghost btn-sm btn-square"
              onClick={() => setOpen(!open)}
            >
              <CaretDown
                size={16}
                className={cn('motion-safe:transition-transform', open && 'rotate-180')}
                aria-hidden
              />
            </button>
          </div>
        </div>

        <Button
          ref={clear}
          // Above the open panel's top edge, which runs underneath it.
          className="relative z-20 h-11 shrink-0 border-base-300 bg-base-100"
          disabled={!removable}
          onClick={onClear}
        >
          {t('components.filterDrawer.clear')}
        </Button>
        {end && (
          <div ref={trailing} className="ml-auto flex shrink-0 items-center gap-2 self-center">
            {end}
          </div>
        )}
      </div>

      {/* Big screens: part of the page, pushing it down. Smaller ones: floats over it. Stays mounted
          so it can slide open and shut: the row grows from 0fr to 1fr. */}
      <div
        inert={!open}
        className={cn(
          'z-10 grid w-full motion-safe:transition-[grid-template-rows,opacity,margin] max-lg:absolute max-lg:top-[calc(2.75rem-1px)] max-lg:left-0 lg:relative',
          open
            ? 'grid-rows-[1fr] opacity-100 ease-enter motion-safe:duration-(--motion-slow) lg:-mt-px'
            : 'pointer-events-none grid-rows-[0fr] opacity-0 ease-out motion-safe:duration-(--motion-base)',
        )}
      >
        <div
          id={panelId}
          className="min-h-0 overflow-hidden rounded-box rounded-tl-none border border-base-300 bg-base-100 max-lg:shadow-lg"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

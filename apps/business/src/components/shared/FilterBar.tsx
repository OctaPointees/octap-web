import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CaretDown, Funnel, X } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import { t } from '@octap/shared/i18n';

/* --------------------------------------------------------------- Panel */

/** One group of the open panel's filters, under its title. */
export function FilterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2 px-5 py-4">
      <legend className="mb-1 float-left w-full text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

/** A filter that can be on alongside others, with how many items it matches. */
export function CheckRow({
  label,
  count,
  checked,
  onChange,
}: {
  label: string;
  count: number;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm">
      <input
        type="checkbox"
        className="checkbox checkbox-primary checkbox-sm"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="text-xs opacity-50 tabular-nums">{fmtNumber(count)}</span>
    </label>
  );
}

/** One of a group's choices, only one of which is on, with how many items it matches. */
export function OptionRow({
  name,
  label,
  count,
  checked,
  onChange,
}: {
  /** The same for every row of the group. */
  name: string;
  label: ReactNode;
  count?: number;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm">
      <input
        type="radio"
        name={name}
        className="radio radio-primary radio-sm"
        checked={checked}
        onChange={onChange}
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && (
        <span className="text-xs opacity-50 tabular-nums">{fmtNumber(count)}</span>
      )}
    </label>
  );
}

/* ----------------------------------------------------------------- Bar */

function ChipTag({ chip, onRemove }: { chip: { label: string }; onRemove?: () => void }) {
  return (
    <span className="badge badge-soft badge-primary h-7 shrink-0 gap-1 pr-1 whitespace-nowrap">
      {chip.label}
      <button
        type="button"
        tabIndex={onRemove ? undefined : -1}
        aria-label={t('components.filterBar.removeFilterLabel', {
          label: chip.label,
        })}
        className="flex size-5 cursor-pointer items-center justify-center rounded-full hover:bg-primary/15"
        onClick={onRemove}
      >
        <X size={12} weight="bold" aria-hidden />
      </button>
    </span>
  );
}

/** Pixels the bar's fixed parts take besides its chips: padding, the label, the caret, gaps. */
const BAR_GAP = 8;
const MORE_WIDTH = 40;
/** From this width the open panel pushes the list down instead of floating over it (`lg`). */
const INLINE_FROM = '(min-width: 64rem)';

/**
 * Narrows a list. Collapsed, it is a bar of the active filters as chips that grows and shrinks with
 * them, with "+N" for those that don't fit and Clear riding along beside it. Opened, the bar becomes
 * the tab of a panel holding every filter: the `children`, such as `FilterColumn`s.
 */
export function FilterBar<Chip extends { id: string; label: string }>({
  chips,
  onRemove,
  onClear,
  end,
  children,
}: {
  /** The active filters, one chip each. */
  chips: Chip[];
  onRemove: (chip: Chip) => void;
  onClear: () => void;
  /** At the far right of the bar's row, such as a view switch. The open panel spans under it. */
  end?: ReactNode;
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

  // How many chips fit beside Clear. Measured from an invisible copy of every chip.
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

  // Closes on Escape. Where it floats over the list, a press outside closes it too, like a menu;
  // on big screens it is part of the page, so the list below stays usable while it is open. A
  // date's calendar is rendered outside the panel but belongs to it: pressing in the calendar keeps
  // the panel open, and Escape closes only the calendar.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) =>
      event.key === 'Escape' && !document.querySelector('[data-date-popup]') && setOpen(false);
    const onPress = (event: PointerEvent) =>
      !window.matchMedia(INLINE_FROM).matches &&
      wrap.current &&
      !wrap.current.contains(event.target as Node) &&
      !(event.target as Element).closest('[data-date-popup]') &&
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
      {t('components.filterBar.filter')}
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
              <ChipTag chip={chip} />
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
              <ChipTag key={chip.id} chip={chip} onRemove={() => onRemove(chip)} />
            ))}
            {hidden > 0 && (
              <button
                type="button"
                className="badge badge-outline h-7 shrink-0 cursor-pointer tabular-nums"
                aria-label={t('components.filterBar.hiddenMoreFilters', {
                  hidden: hidden,
                })}
                onClick={() => setOpen(true)}
              >
                +{hidden}
              </button>
            )}
            {!chips.length && (
              <span className="text-sm opacity-50">{t('components.filterBar.none')}</span>
            )}
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              aria-label={
                open ? t('components.filterBar.hideFilters') : t('components.filterBar.showFilters')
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
          disabled={!chips.length}
          onClick={onClear}
        >
          {t('components.filterBar.clear')}
        </Button>
        {end && (
          <div ref={trailing} className="ml-auto shrink-0 self-center">
            {end}
          </div>
        )}
      </div>

      {/* Big screens: part of the page, pushing the list down. Smaller ones: floats over it. Stays
          mounted so it can slide open and shut: the row grows from 0fr to 1fr, a bit slower in
          than out. */}
      <div
        inert={!open}
        className={cn(
          'z-10 grid w-full motion-safe:transition-[grid-template-rows,opacity,margin] max-lg:absolute max-lg:top-[calc(2.75rem-1px)] max-lg:left-0 lg:relative',
          open
            ? 'grid-rows-[1fr] opacity-100 ease-enter motion-safe:duration-(--motion-slow) lg:-mt-px'
            : 'pointer-events-none grid-rows-[0fr] opacity-0 ease-out motion-safe:duration-(--motion-base)',
        )}
      >
        <div className="min-h-0 overflow-hidden rounded-box rounded-tl-none border border-base-300 bg-base-100 max-lg:shadow-lg">
          <div id={panelId}>{children}</div>
        </div>
      </div>
    </div>
  );
}

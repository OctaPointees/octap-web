import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import { DayPicker, type Matcher } from '@daypicker/react';
import {
  addDays,
  addYears,
  differenceInCalendarDays,
  differenceInMinutes,
  format,
  isSameDay,
  isValid,
  parseISO,
  setHours,
  setMinutes,
  startOfDay,
  startOfMonth,
} from 'date-fns';
import { CalendarBlank } from 'phosphor-react';
import { cn } from '../utils';
import { currentLanguage, t } from '../i18n';
import { calendarLocale, shownDay } from './calendarLocale';
import { ClockDial } from './ClockDial';
import { parseDateRange } from '../utils/parseDateRange';

const DAY_FORMAT = 'yyyy-MM-dd';
/** How many years before and after today the calendar goes when there is no `min` or `max`. */
const YEARS_AROUND = 10;

/**
 * Two `YYYY-MM-DD` days, both included, or with `withTime` two `YYYY-MM-DDTHH:mm` moments. Either
 * is empty when not chosen.
 */
export interface DayRange {
  from: string;
  to: string;
}

function toDate(day: string | undefined) {
  if (!day) return undefined;
  const date = parseISO(day);
  return isValid(date) ? date : undefined;
}

const daysIn = (from: Date, to: Date) => differenceInCalendarDays(to, from) + 1;

/** The time part of a `YYYY-MM-DDTHH:mm` value, or none. */
const timePart = (value: string) => value.split('T')[1] || undefined;
/** Times an end takes when none was typed or chosen: the start and end of its day. */
const START_TIME = '00:00';
const END_TIME = '23:59';

type DateRangeFieldProps = {
  label: string;
  /** Restyles the label. `sr-only` hides it. */
  labelClassName?: string;
  hint?: ReactNode;
  error?: string;
  value: DayRange;
  onValueChange: (value: DayRange) => void;
  /** The first and last day that can be chosen, as `YYYY-MM-DD`. */
  min?: string;
  max?: string;
  /** The longest range that can be chosen, in days, both ends included. */
  maxDays?: number;
  /** Adds a Clear button to the calendar. */
  clearable?: boolean;
  /**
   * Adds a time to each end, so the value is `YYYY-MM-DDTHH:mm`. Days typed without a year are then
   * read as coming up rather than gone, since a time is for planning ahead.
   */
  withTime?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
};

/**
 * A labelled range of days, typed ("13 Jan 2025 - 27 Jan 2025", read by chrono-node through
 * `parseDateRange`) or picked in steps: the first day on a calendar (today to begin with),
 * then the last day on a fresh one that slides in, then both read back with Confirm. Either day can
 * be changed before confirming. Days outside `min`, `max` or `maxDays` are struck through and can't
 * be picked, and the calendar says what the limits are.
 */
export function DateRangeField({
  label,
  labelClassName,
  hint,
  error,
  value,
  onValueChange,
  min,
  max,
  maxDays,
  clearable,
  withTime,
  disabled,
  size = 'md',
  className,
}: DateRangeFieldProps) {
  const id = useId();
  const field = useRef<HTMLDivElement>(null);
  const textInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  /** What is being typed, until it is read. */
  const [draft, setDraft] = useState<string | null>(null);
  /** Why the typed text was refused. It stays in the field, so it can be fixed. */
  const [problem, setProblem] = useState<string | null>(null);
  const from = toDate(value.from);
  const to = toDate(value.to);
  const shownEnd = (date: Date) =>
    withTime ? `${shownDay(date)} ${format(date, 'HH:mm')}` : shownDay(date);
  // A filter can have one end only ("closes from"): show that end rather than nothing.
  const shown =
    from && to
      ? `${shownEnd(from)} - ${shownEnd(to)}`
      : from
        ? `${t('components.dateRangeField.from')} ${shownEnd(from)}`
        : to
          ? `${t('components.dateRangeField.to')} ${shownEnd(to)}`
          : '';
  /** A day, with the time it starts or ends at when the field has times. */
  const withTimeOf = (day: Date, time: string) =>
    withTime ? `${format(day, DAY_FORMAT)}T${time}` : format(day, DAY_FORMAT);
  const shownError = error ?? problem ?? undefined;
  const limits = { min: toDate(min), max: toDate(max), maxDays };
  const note = shownError ?? hint;

  /** The typed text as a range that can be chosen, or why it can't be. */
  const typedRange = (text: string): { range: DayRange } | { problem: string } => {
    if (clearable && !text.trim()) return { range: { from: '', to: '' } };
    const range = parseDateRange(text, { ahead: withTime });
    if (!range) return { problem: t('components.dateRangeField.typeARange') };
    const minDay = toDate(min);
    const maxDay = toDate(max);
    // Wholly outside the days that can be picked: nothing of it can be kept.
    if (maxDay && range.from > maxDay)
      return { problem: t('components.dateRangeField.allAfter', { max: shownDay(maxDay) }) };
    if (minDay && range.to < minDay)
      return { problem: t('components.dateRangeField.allBefore', { min: shownDay(minDay) }) };
    // Partly outside: cut at the first and last day that can be picked, so "Q2 2026" on 15 June
    // reads as 1 April to 15 June.
    const first = minDay && range.from < minDay ? minDay : range.from;
    const last = maxDay && range.to > maxDay ? maxDay : range.to;
    const days = daysIn(first, last);
    if (maxDays && days > maxDays)
      return { problem: t('components.dateRangeField.tooManyDays', { days, maxDays }) };
    // A typed time wins; otherwise the time already chosen, or the start and end of the day. A
    // start typed with a time and no end runs to the end of its last day.
    const chosen = {
      from: withTimeOf(first, range.fromTime ?? timePart(value.from) ?? START_TIME),
      to: withTimeOf(
        last,
        range.toTime ?? (range.fromTime ? END_TIME : (timePart(value.to) ?? END_TIME)),
      ),
    };
    // The calendar refuses an end at or before the start; typing doesn't get round it.
    if (withTime && chosen.to <= chosen.from)
      return { problem: t('components.dateRangeField.endsBeforeItStarts') };
    return { range: chosen };
  };
  /** Reads what was typed: a range that can be chosen is kept; anything else says why. */
  const readDraft = () => {
    if (draft === null) return;
    const typed = typedRange(draft);
    if ('problem' in typed) return setProblem(typed.problem);
    setDraft(null);
    setProblem(null);
    const { range } = typed;
    if (range.from !== value.from || range.to !== value.to) onValueChange(range);
  };

  /**
   * A range from the calendar (or none, from its Clear). It replaces anything typed, so a refused
   * text and its message go with it.
   */
  const pickFromCalendar = (range: DayRange) => {
    setDraft(null);
    setProblem(null);
    onValueChange(range);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && draft !== null) {
      // Reads the range rather than submitting the form: the next Enter does that.
      event.preventDefault();
      readDraft();
    } else if (event.key === 'ArrowDown' && !open) {
      event.preventDefault();
      setOpen(true);
    } else if (event.key === 'Escape' && (draft !== null || open)) {
      // Leaves the range as it was. Stopped here, so it doesn't also close the panel around it.
      event.stopPropagation();
      setDraft(null);
      setProblem(null);
      setOpen(false);
    }
  };

  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <label id={`${id}-label`} htmlFor={id} className={cn('text-sm font-medium', labelClassName)}>
        {label}
      </label>
      <Popover.Root
        open={open}
        onOpenChange={(next, details) => {
          // Pressing or focusing the text is still using the field, so it doesn't close.
          const target =
            details.reason === 'focus-out'
              ? (details.event as globalThis.FocusEvent).relatedTarget // always a FocusEvent here
              : details.event.target;
          const leaving = details.reason === 'focus-out' || details.reason === 'outside-press';
          if (!next && leaving && target instanceof Node && field.current?.contains(target)) {
            details.cancel();
            return;
          }
          setOpen(next);
        }}
      >
        <div
          ref={field}
          className={cn('input w-full min-w-0 pr-1', {
            'input-sm': size === 'sm',
            'input-error': shownError,
          })}
        >
          <input
            ref={textInput}
            id={id}
            type="text"
            autoComplete="off"
            placeholder={t('components.dateRangeField.pickDates')}
            className="min-w-0 grow tabular-nums"
            aria-invalid={shownError ? true : undefined}
            aria-describedby={note ? `${id}-note` : undefined}
            disabled={disabled}
            value={draft ?? shown}
            onChange={(event) => {
              // Typing replaces the calendar: it would show the range from before.
              setDraft(event.target.value);
              setProblem(null);
              setOpen(false);
            }}
            onKeyDown={onKeyDown}
            onBlur={readDraft}
          />
          <Popover.Trigger
            disabled={disabled}
            aria-label={t('components.dateRangeField.openCalendar')}
            aria-describedby={`${id}-label`}
            className="btn btn-square btn-ghost btn-xs shrink-0"
          >
            <CalendarBlank size={16} className="opacity-60" aria-hidden />
          </Popover.Trigger>
        </div>
        <Popover.Portal>
          {/* `data-date-popup` tells anything that closes on an outside press that it belongs here. */}
          <Popover.Positioner
            data-date-popup
            anchor={field}
            side="bottom"
            align="start"
            sideOffset={6}
            collisionPadding={8}
            className="z-50"
          >
            <Popover.Popup
              aria-label={t('components.dateRangeField.calendar')}
              finalFocus={textInput}
              className="origin-(--transform-origin) overflow-hidden rounded-box border border-base-300 bg-base-100 shadow-lg outline-none transition-[scale,opacity] duration-(--motion-fast) ease-enter data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0"
            >
              {withTime ? (
                <RangeWithTime
                  value={{ from, to }}
                  times={{
                    from: timePart(value.from) ?? START_TIME,
                    to: timePart(value.to) ?? END_TIME,
                  }}
                  limits={limits}
                  onConfirm={pickFromCalendar}
                  onCancel={() => setOpen(false)}
                />
              ) : (
                <RangeSteps
                  value={{ from, to }}
                  limits={limits}
                  onConfirm={pickFromCalendar}
                  onCancel={() => setOpen(false)}
                  onClear={
                    clearable && (value.from || value.to)
                      ? () => pickFromCalendar({ from: '', to: '' })
                      : undefined
                  }
                />
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      {note && (
        <p
          id={`${id}-note`}
          role={problem ? 'alert' : undefined}
          className={cn('text-xs', { 'text-error': shownError, 'opacity-60': !shownError })}
        >
          {note}
        </p>
      )}
    </div>
  );
}

/** The day to start on: `day`, kept between the first and last day that can be picked. */
const within = (day: Date, min: Date | undefined, max: Date | undefined) =>
  min && day < min ? min : max && day > max ? max : day;

/** The days that can be picked, and how many at most. */
type Limits = { min: Date | undefined; max: Date | undefined; maxDays: number | undefined };

/** The furthest the last day can go: `maxDays` from the first day, and never past `max`. */
function lastAllowed(first: Date, { max, maxDays }: Limits) {
  const reach = maxDays ? addDays(first, maxDays - 1) : undefined;
  return reach && max ? (reach < max ? reach : max) : (reach ?? max);
}

/** A last day already picked stays if it still fits after a new first day. */
const stillFits = (last: Date | undefined, first: Date, { max, maxDays }: Limits) =>
  !!last && last >= first && (!maxDays || daysIn(first, last) <= maxDays) && (!max || last <= max);

/** "You can pick days from 1 Dec 2026, at most 366 days at a time.", or nothing without limits. */
function limitsText({ min, max, maxDays }: Limits) {
  const limits = [
    min && max
      ? t('components.dateRangeField.betweenMinAndMax', { min: shownDay(min), max: shownDay(max) })
      : min
        ? t('components.dateRangeField.fromMin', { min: shownDay(min) })
        : max
          ? t('components.dateRangeField.untilMax', { max: shownDay(max) })
          : null,
    maxDays ? t('components.dateRangeField.atMostDays', { maxDays }) : null,
  ].filter(Boolean);
  return limits.length ? t('components.dateRangeField.limits', { limits: limits.join(', ') }) : '';
}

/**
 * One month of days for picking an end of the range. Only the two ends are filled; today is
 * tinted; days in `outside` are struck through and can't be picked.
 */
function RangeCalendar({
  first,
  end,
  today,
  outside,
  limits,
  month,
  onMonthChange,
  onPick,
  onHover,
}: {
  first: Date;
  /** The last day shown, picked or hovered. */
  end: Date | undefined;
  today: Date;
  outside: Matcher[];
  limits: Limits;
  month: Date;
  onMonthChange: (month: Date) => void;
  onPick: (day: Date) => void;
  onHover: (day: Date | undefined) => void;
}) {
  const { min, max } = limits;
  const isEnd = (day: Date) => isSameDay(day, first) || (!!end && isSameDay(day, end));
  return (
    <DayPicker
      modifiers={{
        // The two ends are filled.
        range_end_day: end ? [first, end] : first,
        // The days between are lightly tinted; today keeps its own tint.
        range_between_day: (day: Date) =>
          !!end && day > first && day < end && !isSameDay(day, end) && !isSameDay(day, today),
        // Today is tinted, unless it is an end of the range, which is filled.
        current_day: (day: Date) => isSameDay(day, today) && !isEnd(day),
      }}
      modifiersClassNames={{
        // Today in the brand colour at half strength: clearly not an end of the range.
        current_day: '[&_button]:bg-primary/50 [&_button]:text-primary-content',
        range_between_day: '[&_button]:rounded-field [&_button]:bg-primary/10',
        range_end_day:
          '[&_button]:rounded-field [&_button]:bg-primary [&_button]:text-primary-content [&_button]:ring-0',
      }}
      onDayClick={(day, dayModifiers) => !dayModifiers.disabled && onPick(day)}
      onDayMouseEnter={(day) => onHover(day)}
      onDayMouseLeave={() => onHover(undefined)}
      month={month}
      onMonthChange={onMonthChange}
      startMonth={min ?? addYears(max && max < today ? max : today, -YEARS_AROUND)}
      endMonth={max ?? addYears(min && min > today ? min : today, YEARS_AROUND)}
      disabled={outside}
      // Month and weekday names in the page's language, with Vietnamese months numbered.
      {...calendarLocale()}
      weekStartsOn={1}
      className="react-day-picker border-0"
      classNames={{
        // The month on the left and both arrows together on the right. DaisyUI spreads the
        // arrows across the whole width, around the month.
        month_caption: 'rdp-month_caption justify-start px-2 text-sm font-semibold',
        nav: 'rdp-nav w-auto gap-1',
        // Without DaisyUI's `rdp-today`, which fills today like a chosen day:
        // `current_day` marks it instead, so a filled day is always an end of the range.
        today: '',
        // Days that can't be picked are struck through, not just paler.
        disabled:
          'rdp-disabled [&_button]:cursor-not-allowed [&_button]:line-through [&_button]:opacity-30',
        outside: 'rdp-outside opacity-40',
      }}
    />
  );
}

/** The days that can't be picked for an end: before `first` and past the reach on the last day. */
function outsideFor(picking: 'from' | 'to', first: Date, limits: Limits) {
  const outside: Matcher[] = [];
  if (picking === 'to') {
    outside.push({ before: first });
    const until = lastAllowed(first, limits);
    if (until) outside.push({ after: until });
  } else {
    if (limits.min) outside.push({ before: limits.min });
    if (limits.max) outside.push({ after: limits.max });
  }
  return outside;
}

/**
 * One end of the range, as a row: its name on the left ("From"), its day on the right. Pressing it
 * picks that end on the calendar; the end being picked is in the brand colour.
 */
function EndRow({
  label,
  children,
  picking,
  onPick,
  className,
}: {
  label: string;
  /** The day, or what to do when there is none yet. */
  children: ReactNode;
  picking: boolean;
  onPick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={picking}
      className={cn(
        'flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm transition-colors hover:bg-base-200 focus-visible:bg-base-200',
        { 'bg-primary/10 hover:bg-primary/10': picking },
        className,
      )}
      onClick={onPick}
    >
      <span className={cn('opacity-70', { 'font-medium text-primary opacity-100': picking })}>
        {label}
      </span>
      <span className="text-right font-semibold tabular-nums">{children}</span>
    </button>
  );
}

/**
 * A part of an accordion: open, it shows what it holds; closed, it folds away to nothing. The
 * grid's row goes from `0fr` to `1fr`, which animates to the content's own height.
 */
function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div
      inert={!open}
      className={cn(
        // Tailwind has no fractional row sizes; these are what let the height animate.
        'grid grid-rows-[0fr] transition-[grid-template-rows] duration-(--motion-base) ease-move motion-reduce:transition-none',
        { 'grid-rows-[1fr]': open },
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="flex justify-center border-b border-base-300">{children}</div>
      </div>
    </div>
  );
}

/**
 * Days only, as an accordion: a From row and a To row, the calendar open under the one being
 * picked, and Cancel and Confirm along the bottom. Picking the first day moves on to the last; either row picks its end
 * again. Mounted only while open, so each opening starts from the saved range, or with none,
 * from today.
 */
function RangeSteps({
  value,
  limits,
  onConfirm,
  onCancel,
  onClear,
}: {
  value: { from: Date | undefined; to: Date | undefined };
  limits: Limits;
  onConfirm: (range: DayRange) => void;
  onCancel: () => void;
  onClear?: () => void;
}) {
  const { min, max } = limits;
  const [today] = useState(() => startOfDay(new Date()));
  const [picking, setPicking] = useState<'from' | 'to'>('from');
  const [first, setFirst] = useState<Date>(() => value.from ?? within(today, min, max));
  const [last, setLast] = useState<Date | undefined>(value.to);
  const [hovered, setHovered] = useState<Date | undefined>();
  const [month, setMonth] = useState(() => startOfMonth(first));

  const until = lastAllowed(first, limits);
  const fits = (day: Date) => day >= first && (!until || day <= until);
  const choose = (end: 'from' | 'to') => {
    setPicking(end);
    setHovered(undefined);
    setMonth(startOfMonth(end === 'to' ? (last ?? first) : first));
  };
  const pick = (day: Date) => {
    setHovered(undefined);
    if (picking === 'to') return setLast(day);
    setFirst(day);
    if (!stillFits(last, day, limits)) setLast(undefined);
    setPicking('to');
  };

  // The last day shown: while picking it, the hovered day (or the picked one).
  const end = picking === 'to' && hovered && fits(hovered) ? hovered : last;
  const shownEnd = end && end >= first ? end : undefined;
  const footerButton = 'py-3 text-sm transition-colors';
  const calendarFor = (end: 'from' | 'to') => (
    <Fold open={picking === end}>
      <RangeCalendar
        first={first}
        end={shownEnd}
        today={today}
        outside={outsideFor(end, first, limits)}
        limits={limits}
        month={month}
        onMonthChange={setMonth}
        onPick={pick}
        onHover={setHovered}
      />
    </Fold>
  );

  return (
    <div className="flex w-72 flex-col">
      <EndRow
        label={t('components.dateRangeField.from')}
        picking={picking === 'from'}
        onPick={() => choose('from')}
        className="border-b border-base-300"
      >
        {shownDay(first)}
      </EndRow>
      {calendarFor('from')}
      <EndRow
        label={t('components.dateRangeField.to')}
        picking={picking === 'to'}
        onPick={() => choose('to')}
        className="border-b border-base-300"
      >
        {shownEnd
          ? t('components.dateRangeField.dayWithCount', {
              day: shownDay(shownEnd),
              days: t('components.dateRangeField.dayCount', { count: daysIn(first, shownEnd) }),
            })
          : t('components.dateRangeField.pickTheLastDay')}
      </EndRow>
      {calendarFor('to')}
      <div className={cn('grid divide-x divide-base-300', onClear ? 'grid-cols-3' : 'grid-cols-2')}>
        {onClear && (
          <button
            type="button"
            className={cn(footerButton, 'font-medium opacity-70 hover:bg-base-200')}
            onClick={onClear}
          >
            {t('components.dateRangeField.clear')}
          </button>
        )}
        <button
          type="button"
          className={cn(footerButton, 'font-medium hover:bg-base-200')}
          onClick={onCancel}
        >
          {t('components.dateRangeField.cancel')}
        </button>
        <button
          type="button"
          disabled={!last}
          className={cn(
            footerButton,
            'font-semibold text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent',
          )}
          onClick={() =>
            last && onConfirm({ from: format(first, DAY_FORMAT), to: format(last, DAY_FORMAT) })
          }
        >
          {t('components.dateRangeField.confirm')}
        </button>
      </div>
    </div>
  );
}

/** `day` at an `HH:mm` time. */
const atTime = (day: Date, time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return setMinutes(setHours(day, hours), minutes);
};

/** How long from `start` to `end`: "4 days, 3 hours and 7 minutes". */
function durationText(start: Date, end: Date) {
  const total = differenceInMinutes(end, start);
  const parts = [
    { key: 'dayCount', count: Math.floor(total / 1440) },
    { key: 'hourCount', count: Math.floor((total % 1440) / 60) },
    { key: 'minuteCount', count: total % 60 },
  ]
    .filter((part) => part.count > 0)
    .map((part) => t(`components.dateRangeField.${part.key}`, { count: part.count }));
  if (!parts.length) return t('components.dateRangeField.minuteCount', { count: 0 });
  const language = currentLanguage() === 'vi' ? 'vi' : 'en-GB';
  return new Intl.ListFormat(language, { type: 'conjunction' }).format(parts);
}

/** One end's tab: its name on the left, its day and time on the right. */
function EndTab({
  label,
  selected,
  onSelect,
  children,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      className={cn(
        'flex min-w-0 items-center justify-between gap-3 px-4 py-3 text-left text-sm transition-colors hover:bg-base-200',
        { 'bg-primary/10 hover:bg-primary/10': selected },
      )}
      onClick={onSelect}
    >
      <span className={cn('opacity-70', { 'font-medium text-primary opacity-100': selected })}>
        {label}
      </span>
      <span className="truncate font-semibold tabular-nums">{children}</span>
    </button>
  );
}

/**
 * Days and times: a tab for each end along the top, the calendar and a clock side by side for the
 * end whose tab is chosen, and how long the range runs with Cancel and Confirm along the bottom.
 * Picking the first day moves on to the last. Mounted only while open, so each opening starts
 * again from the saved range.
 */
function RangeWithTime({
  value,
  times,
  limits,
  onConfirm,
  onCancel,
}: {
  value: { from: Date | undefined; to: Date | undefined };
  /** The time each end is at, `HH:mm`. */
  times: { from: string; to: string };
  limits: Limits;
  onConfirm: (range: DayRange) => void;
  onCancel: () => void;
}) {
  const { min, max } = limits;
  const [today] = useState(() => startOfDay(new Date()));
  const [picking, setPicking] = useState<'from' | 'to'>('from');
  const [first, setFirst] = useState<Date>(() =>
    value.from ? startOfDay(value.from) : within(today, min, max),
  );
  const [last, setLast] = useState<Date | undefined>(() => value.to && startOfDay(value.to));
  const [fromTime, setFromTime] = useState(times.from);
  const [toTime, setToTime] = useState(times.to);
  const [hovered, setHovered] = useState<Date | undefined>();
  const [month, setMonth] = useState(() => startOfMonth(first));

  const until = lastAllowed(first, limits);
  const fits = (day: Date) => day >= first && (!until || day <= until);
  const choose = (end: 'from' | 'to') => {
    setPicking(end);
    setHovered(undefined);
    setMonth(startOfMonth(end === 'to' ? (last ?? first) : first));
  };
  const pick = (day: Date) => {
    if (picking === 'to') return setLast(day);
    setFirst(day);
    if (!stillFits(last, day, limits)) setLast(undefined);
    setPicking('to');
    setHovered(undefined);
  };

  const end = picking === 'to' && hovered && fits(hovered) ? hovered : last;
  const shownEnd = end && end >= first ? end : undefined;
  const start = atTime(first, fromTime);
  const finish = last && atTime(last, toTime);
  const backwards = !!finish && finish <= start;
  const at = (day: Date, time: string) => `${format(day, DAY_FORMAT)}T${time}`;

  return (
    <div className="flex flex-col">
      <div
        role="tablist"
        className="grid grid-cols-2 divide-x divide-base-300 border-b border-base-300"
      >
        <EndTab
          label={t('components.dateRangeField.from')}
          selected={picking === 'from'}
          onSelect={() => choose('from')}
        >
          {shownDay(first)} {fromTime}
        </EndTab>
        <EndTab
          label={t('components.dateRangeField.to')}
          selected={picking === 'to'}
          onSelect={() => choose('to')}
        >
          {shownEnd
            ? `${shownDay(shownEnd)} ${toTime}`
            : t('components.dateRangeField.pickTheLastDay')}
        </EndTab>
      </div>
      {/* The clock beside the calendar, under it on a narrow screen. */}
      <div className="flex flex-col sm:flex-row">
        <div className="flex justify-center sm:w-72">
          <RangeCalendar
            first={first}
            end={shownEnd}
            today={today}
            outside={outsideFor(picking, first, limits)}
            limits={limits}
            month={month}
            onMonthChange={setMonth}
            onPick={pick}
            onHover={setHovered}
          />
        </div>
        <div className="border-t border-base-300 sm:border-t-0 sm:border-l">
          <ClockDial
            key={picking}
            label={t(
              picking === 'from'
                ? 'components.dateRangeField.fromTime'
                : 'components.dateRangeField.toTime',
            )}
            value={picking === 'from' ? fromTime : toTime}
            onChange={picking === 'from' ? setFromTime : setToTime}
          />
        </div>
      </div>
      <div className="flex items-stretch border-t border-base-300">
        <p
          role="status"
          className={cn('flex min-w-0 grow items-center px-4 py-3 text-sm', {
            'text-error': backwards,
            'text-xs opacity-60': !finish,
          })}
        >
          {backwards
            ? t('components.dateRangeField.endsBeforeItStarts')
            : finish
              ? durationText(start, finish)
              : limitsText(limits)}
        </p>
        <button
          type="button"
          className="border-l border-base-300 px-6 text-sm font-medium transition-colors hover:bg-base-200"
          onClick={onCancel}
        >
          {t('components.dateRangeField.cancel')}
        </button>
        <button
          type="button"
          disabled={!last || backwards}
          className="border-l border-base-300 px-6 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
          onClick={() => last && onConfirm({ from: at(first, fromTime), to: at(last, toTime) })}
        >
          {t('components.dateRangeField.confirm')}
        </button>
      </div>
    </div>
  );
}

import {
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Popover } from '@base-ui/react/popover';
import { DayPicker, type Matcher } from '@daypicker/react';
import { vi } from '@daypicker/react/locale/vi';
import { addYears, format, isValid, parseISO } from 'date-fns';
import { CalendarBlank } from 'phosphor-react';
import { Button } from './Button';
import { cn } from '../utils';
import { parseDate } from '../utils/parseDate';
import { currentLanguage, t } from '../i18n';

/** How many years before and after today the calendar goes when there is no `min` or `max`. */
const YEARS_AROUND = 10;

const DAY_FORMAT = 'yyyy-MM-dd';

/** How a chosen day reads in the field. */
const SHOWN_FORMAT = 'd MMM yyyy';

/** A `YYYY-MM-DD` day as a local date, or undefined when it is empty or not a date. */
function toDate(day: string | undefined) {
  if (!day) return undefined;
  const date = parseISO(day);
  return isValid(date) ? date : undefined;
}

/** The month to open on: the chosen day's, else today's, kept between the bounds. */
function openingMonth(selected: Date | undefined, from: Date | undefined, to: Date | undefined) {
  if (selected) return selected;
  const today = new Date();
  if (from && today < from) return from;
  if (to && today > to) return to;
  return today;
}

/** The first and last month the calendar reaches, always including the chosen day's. */
function monthBounds(selected: Date | undefined, from: Date | undefined, to: Date | undefined) {
  const today = new Date();
  // The bounds count from each other too, so a `min` far ahead still leaves months after it.
  const first = from ?? addYears(to && to < today ? to : today, -YEARS_AROUND);
  const last = to ?? addYears(from && from > today ? from : today, YEARS_AROUND);
  return {
    startMonth: selected && selected < first ? selected : first,
    endMonth: selected && selected > last ? selected : last,
  };
}

type CalendarProps = {
  selected: Date | undefined;
  from: Date | undefined;
  to: Date | undefined;
  onSelect: (date: Date) => void;
};

/** React Day Picker with DaisyUI's styles. Mounted only while open, so it opens on the right month. */
function Calendar({ selected, from, to, onSelect }: CalendarProps) {
  // Follows the selected day, which changes as a date is typed, to its month.
  const [month, setMonth] = useState(() => openingMonth(selected, from, to));
  const [followed, setFollowed] = useState(selected?.getTime());
  if (selected?.getTime() !== followed) {
    setFollowed(selected?.getTime());
    if (selected) setMonth(selected);
  }
  const outside: Matcher[] = [];
  if (from) outside.push({ before: from });
  if (to) outside.push({ after: to });

  return (
    <DayPicker
      mode="single"
      required
      selected={selected}
      onSelect={onSelect}
      month={month}
      onMonthChange={setMonth}
      {...monthBounds(selected, from, to)}
      disabled={outside}
      captionLayout="dropdown"
      // Month and weekday names in the page's language (English is the default).
      locale={currentLanguage() === 'vi' ? vi : undefined}
      weekStartsOn={1}
      className="react-day-picker border-0"
      classNames={{
        // DaisyUI fills today like a selected day, which hides which one is selected. Today is
        // only coloured here, and the selected day is the filled one.
        today: 'font-bold text-primary',
        selected:
          'rdp-selected [&_button]:bg-primary [&_button]:text-primary-content [&_button:hover]:bg-primary',
      }}
    />
  );
}

type DateFieldProps = {
  label: string;
  /** Restyles the label. `sr-only` hides it. */
  labelClassName?: string;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  /** `YYYY-MM-DD`, or `YYYY-MM-DDTHH:mm` with `withTime`. Empty when nothing is chosen. */
  value: string;
  onValueChange: (value: string) => void;
  /** The first and last day that can be chosen, as `YYYY-MM-DD`. */
  min?: string;
  max?: string;
  /** Adds a time beside the date. */
  withTime?: boolean;
  /** Adds a Clear button to the calendar. */
  clearable?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
};

/**
 * A labelled date, typed in almost any format (see `parseDate`) or chosen from the calendar that
 * opens under it. What was typed is read on Enter or on leaving the field; text that isn't a date,
 * or is outside `min` and `max`, goes back to the last date, or to empty.
 */
export function DateField({
  label,
  labelClassName,
  optional,
  hint,
  error,
  value,
  onValueChange,
  min,
  max,
  withTime,
  clearable,
  disabled,
  size = 'md',
  className,
}: DateFieldProps) {
  const id = useId();
  const field = useRef<HTMLDivElement>(null);
  const textInput = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  /** Whether opening the calendar moves focus into it, rather than leaving it where you type. */
  const focusCalendar = useRef(true);
  const [open, setOpen] = useState(false);
  /** What is being typed, until it is read. */
  const [draft, setDraft] = useState<string | null>(null);
  const [day = '', time = ''] = value.split('T');
  const selected = toDate(day);
  const note = error ?? hint;

  /** The typed text as `YYYY-MM-DD`, or null when it isn't a day that can be chosen. */
  const typedDay = () => {
    const date = draft === null ? null : parseDate(draft);
    if (!date) return null;
    const typed = format(date, DAY_FORMAT);
    return (min && typed < min) || (max && typed > max) ? null : typed;
  };
  const save = (nextDay: string) => {
    setDraft(null);
    if (nextDay !== day)
      onValueChange(withTime && nextDay ? `${nextDay}T${time || '00:00'}` : nextDay);
  };
  const choose = (nextDay: string) => {
    save(nextDay);
    setOpen(false);
  };
  const readDraft = () => {
    if (draft === null) return;
    save(clearable && !draft.trim() ? '' : (typedDay() ?? day));
  };
  const openFromInput = (moveFocus: boolean) => {
    focusCalendar.current = moveFocus;
    setOpen(true);
  };
  const focusedDay = () =>
    popup.current?.querySelector<HTMLElement>('.rdp-day_button[tabindex="0"]');

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (draft !== null || open)) {
      // Reads the date rather than submitting the form: the next Enter does that.
      event.preventDefault();
      readDraft();
      setOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (open) focusedDay()?.focus();
      else openFromInput(true);
    } else if (event.key === 'Escape' && (draft !== null || open)) {
      // Leaves the date as it was. Stopped here, so it doesn't also close the panel around the field.
      event.stopPropagation();
      setDraft(null);
      setOpen(false);
    }
  };
  const onBlur = (event: FocusEvent) => {
    readDraft();
    const next = event.relatedTarget;
    if (next && !field.current?.contains(next) && !popup.current?.contains(next)) setOpen(false);
  };

  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <label id={`${id}-label`} htmlFor={id} className={cn('text-sm font-medium', labelClassName)}>
        {label}{' '}
        {optional && (
          <span className="font-normal opacity-50">{t('components.dateField.optional')}</span>
        )}
      </label>
      <div className="flex min-w-0 gap-2">
        <Popover.Root
          open={open}
          onOpenChange={(next, details) => {
            // Pressing or focusing the text is still using the field, so it doesn't close.
            const to =
              details.reason === 'focus-out'
                ? (details.event as globalThis.FocusEvent).relatedTarget // always a FocusEvent for this reason
                : details.event.target;
            const leaving = details.reason === 'focus-out' || details.reason === 'outside-press';
            if (!next && leaving && to instanceof Node && field.current?.contains(to)) {
              details.cancel();
              return;
            }
            if (next) focusCalendar.current = true;
            setOpen(next);
          }}
        >
          <div
            ref={field}
            className={cn('input w-full min-w-0 pr-1', {
              'input-sm': size === 'sm',
              'input-error': error,
            })}
          >
            <input
              ref={textInput}
              id={id}
              type="text"
              autoComplete="off"
              placeholder={t('components.dateField.pickADate')}
              className="min-w-0 grow"
              aria-invalid={error ? true : undefined}
              aria-describedby={note ? `${id}-note` : undefined}
              disabled={disabled}
              value={draft ?? (selected ? format(selected, SHOWN_FORMAT) : '')}
              onChange={(event) => {
                setDraft(event.target.value);
                openFromInput(false);
              }}
              onClick={() => openFromInput(false)}
              onKeyDown={onKeyDown}
              onBlur={onBlur}
            />
            <Popover.Trigger
              disabled={disabled}
              aria-label={t('components.dateField.openCalendar')}
              aria-describedby={`${id}-label`}
              className="btn btn-square btn-ghost btn-xs shrink-0"
            >
              <CalendarBlank size={16} className="opacity-60" aria-hidden />
            </Popover.Trigger>
          </div>
          <Popover.Portal>
            {/* Rendered at the end of the page, so `data-date-popup` tells anything that closes on
                an outside press or Escape that it belongs to the field. */}
            <Popover.Positioner
              data-date-popup
              anchor={field}
              side="bottom"
              align="start"
              sideOffset={6}
              className="z-50"
            >
              <Popover.Popup
                ref={popup}
                aria-label={t('components.dateField.calendar')}
                initialFocus={() => focusCalendar.current && (focusedDay() ?? true)}
                finalFocus={textInput}
                className="origin-(--transform-origin) rounded-box border border-base-300 bg-base-100 shadow-lg outline-none transition-[scale,opacity] duration-(--motion-fast) ease-enter data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0"
              >
                <Calendar
                  selected={toDate(typedDay() ?? day)}
                  from={toDate(min)}
                  to={toDate(max)}
                  onSelect={(date) => choose(format(date, DAY_FORMAT))}
                />
                {clearable && day && (
                  <div className="flex justify-end border-t border-base-300 p-2">
                    <Button className="btn-ghost btn-xs" onClick={() => choose('')}>
                      {t('components.dateField.clear')}
                    </Button>
                  </div>
                )}
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
        {withTime && (
          <input
            type="time"
            aria-label={t('components.dateField.labelTime', { label })}
            className={cn('input w-32 shrink-0', { 'input-error': error })}
            value={time}
            disabled={disabled}
            onChange={(event) => onValueChange(`${day}T${event.target.value}`)}
          />
        )}
      </div>
      {note && (
        <p
          id={`${id}-note`}
          className={cn('text-xs', { 'text-error': error, 'opacity-60': !error })}
        >
          {note}
        </p>
      )}
    </div>
  );
}

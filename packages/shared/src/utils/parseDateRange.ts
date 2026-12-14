import { GB } from 'chrono-node/en';
import type { ParsedComponents } from 'chrono-node';
import {
  addDays,
  addYears,
  format,
  endOfMonth,
  endOfQuarter,
  endOfWeek,
  endOfYear,
  startOfDay,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
  startOfYear,
  subMonths,
  subQuarters,
  subWeeks,
  subYears,
} from 'date-fns';

/**
 * Days from the first to the last, both included, at midnight. A time typed with an end ("1 Dec
 * 09:00") comes as `fromTime` or `toTime`, `HH:mm`; the day stays at midnight.
 */
export interface TypedRange {
  from: Date;
  to: Date;
  fromTime?: string;
  toTime?: string;
}

/** The time a date was typed with, `HH:mm`, or none when only a day was typed. */
const timeOf = (part: ParsedComponents) =>
  part.isCertain('hour') ? format(part.date(), 'HH:mm') : undefined;

/** Weeks start on Monday, as the calendars do. */
const WEEK = { weekStartsOn: 1 } as const;

/** Between the two ends of a typed range: "-", "–", "—", "to", "until", or Vietnamese "đến". */
const SEPARATOR = /\s+(?:-|–|—|to|until|till|đến)\s+/iu;
/** Words before a range or a start that add nothing: "from 1 Jan", "since March", "từ 1/1". */
const LEAD = /^(?:from|since|starting|từ)\s+/iu;

/**
 * A month name followed by a day, "Dec 13", turned round to "13 Dec": chrono reads "Dec 13" as
 * December 2013. Not when a day range follows, as in "Dec 1 - 13", which chrono reads right.
 */
const MONTH_THEN_DAY =
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?![:/.]\d)(?!\s*[-–—]\s*\d{1,2}\b)/gi;
export const dayBeforeMonth = (text: string) => text.replace(MONTH_THEN_DAY, '$2 $1');

const QUARTER_WORDS: Record<string, number> = {
  first: 1,
  '1st': 1,
  second: 2,
  '2nd': 2,
  third: 3,
  '3rd': 3,
  fourth: 4,
  '4th': 4,
};

/**
 * Month names cut short, written out in full: chrono reads "Jan" or "Nov - Jan" only as "January"
 * or "November - January".
 */
const SHORT_MONTH = /\b(jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\.?(?=\s|$|[-–—,/])/gi;
const MONTHS: Record<string, string> = {
  jan: 'January',
  feb: 'February',
  mar: 'March',
  apr: 'April',
  jun: 'June',
  jul: 'July',
  aug: 'August',
  sep: 'September',
  sept: 'September',
  oct: 'October',
  nov: 'November',
  dec: 'December',
};
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const monthName = (number: string) => MONTH_NAMES[Number(number) - 1];

/** Vietnamese phrases, turned into the English chrono reads. Months by number: "tháng 3". */
const VIETNAMESE: [RegExp, string | ((...groups: string[]) => string)][] = [
  [/\bhôm nay\b|\bbây giờ\b/giu, 'today'],
  [/\bhôm qua\b/giu, 'yesterday'],
  [/(\d+)\s+(ngày|tuần|tháng|năm)\s+qua\b/giu, (_, n, unit) => `last ${n} ${UNIT[unit]}`],
  [/(\d+)\s+(ngày|tuần|tháng|năm)\s+trước\b/giu, (_, n, unit) => `${n} ${UNIT[unit]} ago`],
  [/\b(tuần|tháng|quý)\s+này\b/giu, (_, unit) => `this ${PERIOD[unit]}`],
  [/\b(tuần|tháng|quý)\s+trước\b/giu, (_, unit) => `last ${PERIOD[unit]}`],
  [/\bnăm nay\b/giu, 'this year'],
  [/\bnăm (?:ngoái|trước)\b/giu, 'last year'],
  // "15 tháng 3 2026", "15 tháng 3 năm 2026", then "tháng 3 2026", "tháng 3".
  [
    /(\d{1,2})\s+tháng\s+(\d{1,2})(?:\s*,?\s*(?:năm\s+)?(\d{4}))?/giu,
    (_, day, m, year) => `${day} ${monthName(m)}${year ? ` ${year}` : ''}`,
  ],
  [
    /\btháng\s+(\d{1,2})(?:\s*,?\s*(?:năm\s+)?(\d{4}))?/giu,
    (_, m, year) => `${monthName(m)}${year ? ` ${year}` : ''}`,
  ],
];
const UNIT: Record<string, string> = { ngày: 'days', tuần: 'weeks', tháng: 'months', năm: 'years' };
const PERIOD: Record<string, string> = { tuần: 'week', tháng: 'month', quý: 'quarter' };
const fromVietnamese = (text: string) =>
  VIETNAMESE.reduce(
    (out, [pattern, to]) =>
      out.replace(pattern, (...m: string[]) =>
        typeof to === 'string' ? to : (to as (...g: string[]) => string)(...m),
      ),
    text,
  );

/** "last 7 days", "past 3 months": that many days, today the last of them. */
const LAST_SOME = /^(?:last|past|previous)\s+\d+\s+(?:day|week|month|year)s?$/i;

const span = (from: Date, to: Date): TypedRange => ({
  from: startOfDay(from),
  to: startOfDay(to),
});

/**
 * The year for dates typed without one, `from` to `to` as chrono guessed them: the latest that has
 * begun by `now`, or with `ahead`, the first that hasn't ended.
 */
function guessYear(from: Date, to: Date, now: Date, ahead: boolean) {
  if (ahead)
    return to < startOfDay(now) ? 1 : from > now && addYears(to, -1) >= startOfDay(now) ? -1 : 0;
  // Without `ahead`, a range across a new year ("Nov - Jan" in December) is the last one, not
  // one that runs on into the year still to come.
  if (from > now) return -1;
  return to.getFullYear() > from.getFullYear() && startOfMonth(to) > now ? -1 : 0;
}

/** A quarter, by number and year. Without a year, see `guessYear`. */
function quarter(number: number, year: number | null, now: Date, ahead: boolean): TypedRange {
  let start = new Date(year ?? now.getFullYear(), (number - 1) * 3, 1);
  if (year === null) start = addYears(start, guessYear(start, endOfQuarter(start), now, ahead));
  return span(start, endOfQuarter(start));
}

/** "Q1", "Q1 2026", "2026 Q1", "first quarter", "1st quarter of 2026", "quý 1 2026". */
function typedQuarter(text: string, now: Date, ahead: boolean): TypedRange | null {
  const numbered =
    /^q([1-4])(?:\s*,?\s*(\d{4}))?$/i.exec(text) ?? /^(\d{4})\s*,?\s*q([1-4])$/i.exec(text);
  if (numbered) {
    const yearFirst = numbered[1].length === 4;
    const number = Number(yearFirst ? numbered[2] : numbered[1]);
    const year = yearFirst ? numbered[1] : numbered[2];
    return quarter(number, year ? Number(year) : null, now, ahead);
  }
  const worded =
    /^(?:the\s+)?(first|1st|second|2nd|third|3rd|fourth|4th)\s+quarter(?:\s+(?:of\s+)?(\d{4}))?$/i.exec(
      text,
    );
  if (worded)
    return quarter(
      QUARTER_WORDS[worded[1].toLowerCase()],
      worded[2] ? Number(worded[2]) : null,
      now,
      ahead,
    );
  const vietnamese = /^quý\s*([1-4])(?:\s*(?:năm\s*)?(\d{4}))?$/iu.exec(text);
  if (vietnamese)
    return quarter(Number(vietnamese[1]), vietnamese[2] ? Number(vietnamese[2]) : null, now, ahead);
  return null;
}

/** "this week", "last month", "previous quarter", "this year": the whole period. */
function typedPeriod(text: string, now: Date): TypedRange | null {
  const match = /^(this|last|previous)\s+(week|month|quarter|year)$/i.exec(text);
  if (!match) return null;
  const previous = match[1].toLowerCase() !== 'this';
  switch (match[2].toLowerCase()) {
    case 'week': {
      const day = previous ? subWeeks(now, 1) : now;
      return span(startOfWeek(day, WEEK), endOfWeek(day, WEEK));
    }
    case 'month': {
      const day = previous ? subMonths(now, 1) : now;
      return span(startOfMonth(day), endOfMonth(day));
    }
    case 'quarter': {
      const day = previous ? subQuarters(now, 1) : now;
      return span(startOfQuarter(day), endOfQuarter(day));
    }
    default: {
      const day = previous ? subYears(now, 1) : now;
      return span(startOfYear(day), endOfYear(day));
    }
  }
}

/**
 * A date that names a month but not a day: "Jan 2026", "March". Relative phrases with a guessed
 * day ("past 3 months") have a certain year and move with the reference day, so they aren't.
 */
const namesMonth = (part: ParsedComponents, relative: boolean) =>
  !part.isCertain('day') && part.isCertain('month') && (!part.isCertain('year') || !relative);

/** The whole month a date names. Without a year, see `guessYear`. */
function month(part: ParsedComponents, now: Date, ahead: boolean): TypedRange {
  let start = startOfMonth(part.date());
  if (!part.isCertain('year'))
    start = addYears(start, guessYear(start, endOfMonth(start), now, ahead));
  return span(start, endOfMonth(start));
}

/** Whether chrono reads `text` differently on another day, as it does "30 days ago". */
function isRelative(text: string, now: Date) {
  const other = GB.parseDate(text, addYears(now, -3));
  const here = GB.parseDate(text, now);
  return !!other && !!here && other.getTime() !== here.getTime();
}

/**
 * One end of a range, or a range on its own: a quarter, a year, a period ("last month"), a month,
 * a day, or a relative day ("30 days ago", "past 3 months"), which runs up to today.
 */
function typedPart(text: string, now: Date, ahead: boolean): TypedRange | null {
  // "now" carries the time of day, which chrono would otherwise refuse as more than a day.
  if (/^(?:now|today)$/i.test(text)) return span(now, now);
  const quarterRange = typedQuarter(text, now, ahead);
  if (quarterRange) return quarterRange;
  if (/^\d{4}$/.test(text)) {
    const start = new Date(Number(text), 0, 1);
    return span(start, endOfYear(start));
  }
  const named = typedPeriod(text, now);
  if (named) return named;

  const [found, ...others] = GB.parse(text, now);
  if (!found || others.length || found.text !== text || found.end) return null;
  const { start } = found;
  const time = timeOf(start);
  // Relative phrases ("30 days ago") carry a year; a date without one only seems to move.
  const relative = start.isCertain('year') && isRelative(text, now);
  if (namesMonth(start, relative)) return month(start, now, ahead);
  // "30 days ago", "last 30 days", "past 3 months", "yesterday": from then up to today.
  if (relative && !time) {
    // "last 7 days" is seven days with today, not eight.
    const day = LAST_SOME.test(text) ? addDays(start.date(), 1) : start.date();
    return day <= now ? span(day, now) : span(now, day);
  }
  // A time alone ("09:00") is on today.
  if (!start.isCertain('day') && !time) return null;
  // Without a year, see `guessYear`: "13 May" in December is this May, or next with `ahead`.
  let day = start.date();
  if (!start.isCertain('year'))
    day = addYears(day, guessYear(startOfDay(day), startOfDay(day), now, ahead));
  // A time typed on one day is when it starts; when it ends is left to the field.
  return { ...span(day, day), fromTime: time };
}

/**
 * A range as chrono reads it, when it reads the whole text as one. An end that names only a month
 * ("Jan 2026 - Mar 2026") widens to the whole month; relative ends ("10 months ago - now") don't.
 */
function chronoRange(text: string, now: Date, ahead: boolean): TypedRange | null {
  const [found, ...others] = GB.parse(text, now);
  if (!found || others.length || found.text !== text || !found.end) return null;
  const { start, end } = found;
  // Relative phrases ("30 days ago") carry a year; a date without one only seems to move.
  const relative = start.isCertain('year') && isRelative(text, now);
  const from = namesMonth(start, relative) ? startOfMonth(start.date()) : start.date();
  const to = namesMonth(end, relative) ? endOfMonth(end.date()) : end.date();
  // Without a year, see `guessYear`: "1 May - 13 May" in December is this May.
  const times = { fromTime: timeOf(start), toTime: timeOf(end) };
  const years =
    !relative && !start.isCertain('year') && !end.isCertain('year')
      ? guessYear(startOfDay(from), startOfDay(to), now, ahead)
      : 0;
  return { ...span(addYears(from, years), addYears(to, years)), ...times };
}

/**
 * The days someone typed as a range, read with chrono-node and a few rules of our own:
 *
 * - Two ends: "13 Jan 2025 - 27 Jan 2025", "13/01/2025 - 27/01/2025", "13-27 Jan 2025",
 *   "Jan - Mar 2026", "10 months ago - today", "from 10 months ago to now", "1/1 đến 31/1".
 * - A start that runs to today: "last 30 days" (30 days, today the last), "30 days before today",
 *   "past 3 months", "since 1 Jan 2026". With `ahead`, "since 1 Dec" is just that day.
 * - A named period: "this month", "last week", "this year", "2025", "March", "Jan 2026",
 *   "Q1 2026", "first quarter", "quý 2", all of it, even the part still to come.
 * - One day: "13 Jan 2026"; with a time, "13 Jan 2026 09:00" starts then.
 * - Vietnamese: "hôm nay", "30 ngày qua", "tháng này", "quý trước", "tháng 3 2026", "15 tháng 3",
 *   "1/1 đến 31/1", "quý 1 2026".
 *
 * Nothing is cut at today here: the field cuts a range at its own first and last day. Dates typed
 * without a year are the latest that has begun, or with `ahead` (for planning, as a campaign does),
 * the first that hasn't ended.
 * Earlier day first, whichever order the ends were typed in. Null when the text isn't one of these.
 */
export function parseDateRange(
  text: string,
  { now = new Date(), ahead = false }: { now?: Date; ahead?: boolean } = {},
): TypedRange | null {
  const today = startOfDay(now);
  const spaced = dayBeforeMonth(
    fromVietnamese(text.trim().replace(/\s+/g, ' ')).replace(
      SHORT_MONTH,
      (word) => MONTHS[word.replace('.', '').toLowerCase()],
    ),
  );
  // "since 1 Jan 2026" runs to today; "from 1 Jan" alone too.
  const sinceDay = LEAD.test(spaced);
  const typed = spaced.replace(LEAD, '');
  if (!typed) return null;

  let range = chronoRange(typed, now, ahead);
  if (!range) {
    const sides = typed.split(SEPARATOR);
    if (sides.length === 2) {
      const last = typedPart(sides[1], now, ahead);
      // "Jan - Mar 2026": the first end takes the year from the last when it has none.
      const first =
        last && !/\d{4}/.test(sides[0])
          ? (typedPart(`${sides[0]} ${last.to.getFullYear()}`, now, ahead) ??
            typedPart(sides[0], now, ahead))
          : typedPart(sides[0], now, ahead);
      if (first && last) {
        // "Nov - Jan" with no year: the November before that January.
        const back = first.from > last.to && !/\d{4}/.test(typed) ? -1 : 0;
        range = {
          from: addYears(first.from, back),
          to: last.to,
          fromTime: first.fromTime,
          toTime: last.toTime ?? last.fromTime,
        };
      }
    } else if (sides.length === 1) {
      const part = typedPart(typed, now, ahead);
      range = part && sinceDay && part.from <= today ? { from: part.from, to: today } : part;
    }
  }
  if (!range) return null;

  // Earlier day first; each end keeps its own time.
  const { from, to, fromTime, toTime } = range;
  return from <= to
    ? { from, to, fromTime, toTime }
    : { from: to, to: from, fromTime: toTime, toTime: fromTime };
}

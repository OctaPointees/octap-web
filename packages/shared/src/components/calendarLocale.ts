import { vi } from '@daypicker/react/locale/vi';
import type { DayPickerProps } from '@daypicker/react';
import { format } from 'date-fns';
import { currentLanguage } from '../i18n';

/**
 * Vietnamese writes months as numbers ("Tháng 10", "13/10/2026"), but date-fns' `vi` locale spells
 * them out ("Tháng Mười"). These keep the calendar's weekday names from the locale and number the
 * months.
 */
const monthNumber = (date: Date) => date.getMonth() + 1;

/** The calendar's language: its locale and, for Vietnamese, numbered month captions. */
export function calendarLocale(): Pick<DayPickerProps, 'locale' | 'formatters'> {
  if (currentLanguage() !== 'vi') return {};
  return {
    locale: vi,
    formatters: {
      formatCaption: (month) => `Tháng ${monthNumber(month)} năm ${month.getFullYear()}`,
      formatMonthDropdown: (month) => `Tháng ${monthNumber(month)}`,
    },
  };
}

/** A day as a field shows it: "13 Oct 2026", or "13/10/2026" in Vietnamese. */
export const shownDay = (date: Date) =>
  format(date, currentLanguage() === 'vi' ? 'dd/MM/yyyy' : 'd MMM yyyy');

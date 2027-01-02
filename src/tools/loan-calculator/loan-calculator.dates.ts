import { isLeapJalaaliYear, isValidJalaaliDate, jalaaliMonthLength, toGregorian, toJalaali } from 'jalaali-js';

export type CalendarName = 'gregorian' | 'jalali';

/** A day, as the number of days since 1970-01-01. It has no time zone, so days can simply be subtracted. */
export type Day = number;

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

export interface Calendar {
  toParts: (day: Day) => DateParts;
  fromParts: (parts: DateParts) => Day;
  monthLength: (year: number, month: number) => number;
  isLeapYear: (year: number) => boolean;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const gregorian: Calendar = {
  toParts(day) {
    const date = new Date(day * MS_PER_DAY);
    return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
  },
  fromParts: ({ year, month, day }) => Date.UTC(year, month - 1, day) / MS_PER_DAY,
  monthLength: (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate(),
  isLeapYear: (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0,
};

const jalali: Calendar = {
  toParts(day) {
    const { year, month, day: dayOfMonth } = gregorian.toParts(day);
    const { jy, jm, jd } = toJalaali(year, month, dayOfMonth);
    return { year: jy, month: jm, day: jd };
  },
  fromParts({ year, month, day }) {
    const { gy, gm, gd } = toGregorian(year, month, day);
    return gregorian.fromParts({ year: gy, month: gm, day: gd });
  },
  monthLength: jalaaliMonthLength,
  isLeapYear: isLeapJalaaliYear,
};

export const calendars: Record<CalendarName, Calendar> = { gregorian, jalali };

/** The same day some months later, or the last day of that month when it is shorter. */
export function addMonths(day: Day, months: number, calendar: Calendar): Day {
  const parts = calendar.toParts(day);
  const monthIndex = parts.year * 12 + (parts.month - 1) + months;
  const year = Math.floor(monthIndex / 12);
  const month = monthIndex - year * 12 + 1;

  return calendar.fromParts({ year, month, day: Math.min(parts.day, calendar.monthLength(year, month)) });
}

export function toEndOfMonth(day: Day, calendar: Calendar): Day {
  const { year, month } = calendar.toParts(day);
  return calendar.fromParts({ year, month, day: calendar.monthLength(year, month) });
}

function toLatinDigits(text: string): string {
  return text.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 0xf));
}

/**
 * Reads a date such as 2026-12-30 or 1405/10/09. The calendar comes from the year, whatever the one in
 * use for the loan: no loan starts in the 15th century, or in the 21st century of the Jalali calendar.
 */
export function parseDay(text: string): Day | undefined {
  const match = toLatinDigits(text.trim()).match(/^(\d{4})([-/])(\d{1,2})\2(\d{1,2})$/);
  if (!match) {
    return undefined;
  }

  const [year, month, day] = [Number(match[1]), Number(match[3]), Number(match[4])];
  if (year >= 1200 && year < 1700) {
    return isValidJalaaliDate(year, month, day) ? jalali.fromParts({ year, month, day }) : undefined;
  }

  const isValid = year >= 1700 && month >= 1 && month <= 12 && day >= 1 && day <= gregorian.monthLength(year, month);
  return isValid ? gregorian.fromParts({ year, month, day }) : undefined;
}

export function formatDay(day: Day, calendarName: CalendarName): string {
  const { year, month, day: dayOfMonth } = calendars[calendarName].toParts(day);
  const separator = calendarName === 'jalali' ? '/' : '-';
  return [year, String(month).padStart(2, '0'), String(dayOfMonth).padStart(2, '0')].join(separator);
}

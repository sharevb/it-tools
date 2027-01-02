import {
  type Calendar,
  type CalendarName,
  type Day,
  addMonths,
  calendars,
  toEndOfMonth,
} from './loan-calculator.dates';

// The schedule follows pyloan (https://github.com/sudo-dakix/pyloan), MIT License, Copyright (c) 2021 Da.Ki.X:
// payment dates, day count conventions, interest between extra payments and last payment.

export type LoanType = 'annuity' | 'linear' | 'interest-only';
export type DayCount = '30E/360 ISDA' | '30E/360' | 'A/365' | 'A/360' | 'A/A';
export type PaymentsPerYear = 12 | 4 | 2 | 1;

export interface ExtraPayment {
  amount: number;
  firstDay: Day;
  /** 0 for a single payment. */
  paymentsPerYear: PaymentsPerYear | 0;
  /** How many times it is paid, until the end of the loan when missing. */
  count?: number;
}

export interface Loan {
  type: LoanType;
  amount: number;
  /** Yearly interest rate, in percents. */
  rate: number;
  numberOfPayments: number;
  paymentsPerYear: PaymentsPerYear;
  startDay: Day;
  firstPaymentDay?: Day;
  /** Pay on the last day of the month. */
  endOfMonth?: boolean;
  /** Number of payments at the beginning with interest only. */
  interestOnlyPayments?: number;
  dayCount: DayCount;
  calendar: CalendarName;
  /** Fixed amount of a regular payment, instead of the one that repays the loan on time. Annuity only. */
  payment?: number;
  extraPayments?: ExtraPayment[];
  /** What an extra payment changes: the end of the loan, or the amount of the next payments. */
  extraPaymentEffect?: 'shorter-term' | 'lower-payment';
  /** Paid when the loan starts. */
  upfrontFee?: number;
  /** Paid along with each regular payment. */
  paymentFee?: number;
  /** Decimals of the currency. */
  decimals?: number;
}

export interface ScheduleRow {
  /** Position of the regular payment, missing when the row is only an extra payment. */
  number?: number;
  day: Day;
  payment: number;
  interest: number;
  principal: number;
  extra: number;
  balance: number;
}

export interface LoanSchedule {
  rows: ScheduleRow[];
  /** First regular payment that repays a part of the loan. */
  regularPayment: number;
  numberOfPayments: number;
  totalInterest: number;
  totalExtra: number;
  totalFees: number;
  /** Everything paid: principal, interest, extra payments and fees. */
  totalPaid: number;
  /** What is still due after the last payment. */
  remainingBalance: number;
  lastDay: Day;
}

export const MAX_PAYMENTS = 1200;

const daysOf30E360 = (from: Day, to: Day, calendar: Calendar, capDay: (day: Day) => number) => {
  const [start, end] = [calendar.toParts(from), calendar.toParts(to)];
  return 360 * (end.year - start.year) + 30 * (end.month - start.month) + (capDay(to) - capDay(from));
};

const dayCounts: Record<DayCount, (from: Day, to: Day, calendar: Calendar) => { days: number; year: number }> = {
  '30E/360 ISDA': (from, to, calendar) => ({
    days: daysOf30E360(from, to, calendar, (value) => {
      const { year, month, day } = calendar.toParts(value);
      return day === calendar.monthLength(year, month) ? 30 : day;
    }),
    year: 360,
  }),
  '30E/360': (from, to, calendar) => ({
    days: daysOf30E360(from, to, calendar, (value) => Math.min(calendar.toParts(value).day, 30)),
    year: 360,
  }),
  'A/365': (from, to) => ({ days: to - from, year: 365 }),
  'A/360': (from, to) => ({ days: to - from, year: 360 }),
  'A/A': (from, to, calendar) => ({
    days: to - from,
    year: calendar.isLeapYear(calendar.toParts(to).year) ? 366 : 365,
  }),
};

function createRounding(decimals: number) {
  const unit = 10 ** decimals;
  // The small addition is for halves that binary numbers store as slightly less, such as 1.005
  return (value: number) => (Math.sign(value) * Math.round(Math.abs(value) * unit + 1e-6)) / unit;
}

function getPaymentDays(loan: Loan): Day[] {
  const calendar = calendars[loan.calendar];
  const months = 12 / loan.paymentsPerYear;

  if (loan.firstPaymentDay !== undefined) {
    const firstDay = Math.max(loan.firstPaymentDay, loan.startDay);
    return Array.from({ length: loan.numberOfPayments }, (_, i) => addMonths(firstDay, i * months, calendar));
  }

  if (!loan.endOfMonth) {
    return Array.from({ length: loan.numberOfPayments }, (_, i) =>
      addMonths(loan.startDay, (i + 1) * months, calendar),
    );
  }

  // The month the loan starts in has a payment too, unless it starts on its last day
  const firstMonthEnd = toEndOfMonth(loan.startDay, calendar);
  const offset = firstMonthEnd === loan.startDay ? 1 : 0;
  return Array.from({ length: loan.numberOfPayments }, (_, i) =>
    toEndOfMonth(addMonths(firstMonthEnd, (i + offset) * months, calendar), calendar),
  );
}

function getExtraPayments(loan: Loan, lastDay: Day): Map<Day, number> {
  const calendar = calendars[loan.calendar];
  const extras = new Map<Day, number>();

  for (const { amount, firstDay, paymentsPerYear, count } of loan.extraPayments ?? []) {
    const times = paymentsPerYear === 0 ? 1 : (count ?? Number.POSITIVE_INFINITY);
    for (let i = 0; i < times; i++) {
      const day = paymentsPerYear === 0 ? firstDay : addMonths(firstDay, (i * 12) / paymentsPerYear, calendar);
      if (day > lastDay) {
        break;
      }
      if (day > loan.startDay) {
        extras.set(day, (extras.get(day) ?? 0) + amount);
      }
    }
  }

  return extras;
}

/**
 * The payment that brings a balance to zero: today's value of one unit paid now and after each of the next
 * periods, whatever their length, tells how many times the payment fits in the balance.
 */
function getLevelPayment(balanceWithInterest: number, nextPeriodRates: number[]): number {
  let discount = 1;
  let value = 1;
  for (const rate of nextPeriodRates) {
    discount /= 1 + rate;
    value += discount;
  }
  return balanceWithInterest / value;
}

export function getSchedule(loan: Loan): LoanSchedule {
  const calendar = calendars[loan.calendar];
  const round = createRounding(loan.decimals ?? 2);
  const getDayCount = (from: Day, to: Day) => dayCounts[loan.dayCount](from, to, calendar);
  const yearlyRate = loan.rate / 100;

  const paymentDays = getPaymentDays(loan);
  const lastPaymentDay = paymentDays.at(-1) ?? loan.startDay;
  const extras = getExtraPayments(loan, lastPaymentDay);
  const extraDays = [...extras.keys()].sort((a, b) => a - b);
  const periodRates = paymentDays.map((day, i) => {
    const { days, year } = getDayCount(i === 0 ? loan.startDay : paymentDays[i - 1], day);
    return (yearlyRate * days) / year;
  });

  const interestOnlyPayments = loan.type === 'interest-only' ? loan.numberOfPayments : (loan.interestOnlyPayments ?? 0);
  const hasFixedPayment = loan.type === 'annuity' && loan.payment !== undefined;

  const rows: ScheduleRow[] = [];
  let balance = round(loan.amount);
  let regularAmount: number | undefined = hasFixedPayment ? loan.payment : undefined;
  let nextExtra = 0;

  for (let i = 0; i < paymentDays.length && balance > 0; i++) {
    const periodStart = i === 0 ? loan.startDay : paymentDays[i - 1];
    const periodEnd = paymentDays[i];

    // Interest runs on what is still due, so an extra payment inside the period splits it.
    let interest = 0;
    let elapsed = 0;
    const { year } = getDayCount(periodStart, periodEnd);
    const accrueUntil = (day: Day) => {
      const { days } = getDayCount(periodStart, day);
      interest += round((balance * yearlyRate * (days - elapsed)) / year);
      elapsed = days;
    };

    let hasExtra = false;
    for (; nextExtra < extraDays.length && extraDays[nextExtra] < periodEnd; nextExtra++) {
      const day = extraDays[nextExtra];
      accrueUntil(day);
      const extra = round(Math.min(extras.get(day) ?? 0, balance));
      balance = round(balance - extra);
      hasExtra = true;
      rows.push({ day, payment: 0, interest: 0, principal: 0, extra, balance });
    }
    accrueUntil(periodEnd);
    interest = round(interest);

    const isInterestOnly = i < interestOnlyPayments;
    if (!isInterestOnly && !hasFixedPayment) {
      const isRecalculated = loan.extraPaymentEffect === 'lower-payment' && (hasExtra || rows.at(-1)?.extra);
      if (regularAmount === undefined || isRecalculated) {
        regularAmount =
          loan.type === 'annuity'
            ? round(getLevelPayment(balance + interest, periodRates.slice(i + 1)))
            : balance / (paymentDays.length - i);
      }
    }

    let principal = 0;
    if (!isInterestOnly && regularAmount !== undefined) {
      const isLast = i === paymentDays.length - 1 && !hasFixedPayment;
      const due = loan.type === 'annuity' ? regularAmount - interest : regularAmount;
      principal = round(isLast ? balance : Math.min(due, balance));
    }
    balance = round(balance - principal);

    let extra = 0;
    if (extraDays[nextExtra] === periodEnd) {
      extra = round(Math.min(extras.get(periodEnd) ?? 0, balance));
      balance = round(balance - extra);
      nextExtra++;
    }

    // An extra payment can end the loan between two payments: the interest since then is all that is left.
    rows.push({
      number: i + 1,
      day: periodEnd,
      payment: round(principal + interest),
      interest,
      principal,
      extra,
      balance,
    });
  }

  const sum = (pick: (row: ScheduleRow) => number) => round(rows.reduce((total, row) => total + pick(row), 0));
  const regularRows = rows.filter(({ number }) => number !== undefined);
  const firstRepayment = regularRows.find(({ principal }) => principal > 0) ?? regularRows[0];
  const totalInterest = sum((row) => row.interest);
  const totalExtra = sum((row) => row.extra);
  const totalFees = round((loan.upfrontFee ?? 0) + (loan.paymentFee ?? 0) * regularRows.length);

  return {
    rows,
    regularPayment: firstRepayment?.payment ?? 0,
    numberOfPayments: regularRows.length,
    totalInterest,
    totalExtra,
    totalFees,
    totalPaid: round(sum((row) => row.payment + row.extra) + totalFees),
    remainingBalance: balance,
    lastDay: rows.at(-1)?.day ?? loan.startDay,
  };
}

const withoutExtras = (loan: Loan): Loan => ({ ...loan, extraPayments: [] });

/** The amount that can be borrowed for a regular payment. Annuity only. */
export function solveAmount(loan: Loan, payment: number): number {
  // The payment is proportional to the amount. A large one keeps the rounding out of the result.
  const reference = 1e9;
  const { regularPayment } = getSchedule({ ...withoutExtras(loan), amount: reference, payment: undefined });
  return createRounding(loan.decimals ?? 2)((reference * payment) / regularPayment);
}

/** How many payments are needed to repay the loan, or undefined if it never ends. Annuity only. */
export function solveNumberOfPayments(loan: Loan, payment: number): number | undefined {
  const { remainingBalance, numberOfPayments } = getSchedule({
    ...withoutExtras(loan),
    numberOfPayments: MAX_PAYMENTS,
    payment,
  });
  return remainingBalance > 0 ? undefined : numberOfPayments;
}

function bisect(isTooLow: (value: number) => boolean, max: number): number | undefined {
  if (isTooLow(max)) {
    return undefined;
  }
  let [low, high] = [0, max];
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (isTooLow(middle)) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return (low + high) / 2;
}

/** The yearly rate behind a regular payment, in percents, or undefined if there is none. Annuity only. */
export function solveRate(loan: Loan, payment: number): number | undefined {
  // Scaled up, so that the payment is not rounded to the cent
  const scale = 1e9 / loan.amount;
  const getPayment = (rate: number) =>
    getSchedule({ ...withoutExtras(loan), amount: 1e9, rate, payment: undefined }).regularPayment / scale;

  // The tolerance is for the rounding of the payment, when it only covers the amount
  if (getPayment(0) > payment * (1 + 1e-7)) {
    return undefined;
  }
  return bisect((rate) => getPayment(rate) < payment, 1000);
}

/**
 * The effective yearly rate, in percents: the one that makes everything paid worth what was received, fees
 * included. It goes by the actual dates, with years of 365 days, like XIRR in spreadsheets.
 */
export function getEffectiveRate(loan: Loan): number | undefined {
  const { rows, remainingBalance, lastDay } = getSchedule(withoutExtras(loan));
  const received = loan.amount - (loan.upfrontFee ?? 0);
  if (received <= 0 || rows.length === 0) {
    return undefined;
  }

  const flows = rows.map(({ day, payment }) => ({ day, amount: payment + (loan.paymentFee ?? 0) }));
  flows.push({ day: lastDay, amount: remainingBalance });
  const getValue = (rate: number) =>
    flows.reduce((total, { day, amount }) => total + amount / (1 + rate) ** ((day - loan.startDay) / 365), 0);

  if (getValue(0) <= received) {
    return 0;
  }
  const rate = bisect((value) => getValue(value) > received, 100);
  return rate === undefined ? undefined : rate * 100;
}

export interface YearRow {
  year: number;
  payment: number;
  interest: number;
  principal: number;
  extra: number;
  balance: number;
}

/** Totals of each year of the calendar in use, with the balance at its end. */
export function groupByYear(rows: ScheduleRow[], calendarName: CalendarName, decimals = 2): YearRow[] {
  const round = createRounding(decimals);
  const years = new Map<number, YearRow>();

  for (const { day, payment, interest, principal, extra, balance } of rows) {
    const { year } = calendars[calendarName].toParts(day);
    const total = years.get(year) ?? { year, payment: 0, interest: 0, principal: 0, extra: 0, balance };
    years.set(year, {
      year,
      payment: round(total.payment + payment),
      interest: round(total.interest + interest),
      principal: round(total.principal + principal),
      extra: round(total.extra + extra),
      balance,
    });
  }

  return [...years.values()];
}

export function toCsv(table: (string | number)[][]): string {
  const escape = (value: string | number) => {
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return table.map((row) => row.map(escape).join(',')).join('\n');
}

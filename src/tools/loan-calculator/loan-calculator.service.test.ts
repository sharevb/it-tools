import { describe, expect, it } from 'vitest';
import { calendars, formatDay, parseDay } from './loan-calculator.dates';
import { pyloanSchedules } from './loan-calculator.fixtures';
import {
  type Loan,
  getEffectiveRate,
  getSchedule,
  groupByYear,
  solveAmount,
  solveNumberOfPayments,
  solveRate,
  toCsv,
} from './loan-calculator.service';

function day(text: string) {
  const value = parseDay(text);
  if (value === undefined) {
    throw new Error(`invalid date ${text}`);
  }
  return value;
}

const loan: Loan = {
  type: 'annuity',
  amount: 200_000,
  rate: 6,
  numberOfPayments: 360,
  paymentsPerYear: 12,
  startDay: day('2026-01-15'),
  dayCount: '30E/360 ISDA',
  calendar: 'gregorian',
};

const dates = (value: Loan) => getSchedule(value).rows.map((row) => formatDay(row.day, value.calendar));

describe('loan-calculator', () => {
  describe('agrees with pyloan', () => {
    const eom = { ...loan, endOfMonth: true };
    it.each<[string, Loan]>([
      ['standard_annuity_loan', { ...eom, startDay: day('2022-01-01'), payment: 1199.1 }],
      [
        'annuity_with_special_payment',
        {
          ...eom,
          amount: 300_000,
          rate: 5,
          numberOfPayments: 240,
          startDay: day('2024-01-31'),
          extraPayments: [{ amount: 25_000, firstDay: day('2025-01-31'), paymentsPerYear: 1, count: 1 }],
        },
      ],
      [
        'bug_special_payment_on_odd_date',
        {
          ...eom,
          amount: 300_000,
          rate: 3.5,
          startDay: day('2025-09-07'),
          payment: 1347.13,
          extraPayments: [{ amount: 1300, firstDay: day('2026-01-05'), paymentsPerYear: 4, count: 8 }],
        },
      ],
      [
        'linear_loan_with_interest_only',
        {
          ...eom,
          type: 'linear',
          amount: 150_000,
          rate: 4.5,
          numberOfPayments: 60,
          paymentsPerYear: 4,
          startDay: day('2023-06-15'),
          interestOnlyPayments: 4,
        },
      ],
    ])('%s', (name, value) => {
      const { rows, totalInterest } = getSchedule(value);
      const reference = pyloanSchedules[name];

      expect(rows).toHaveLength(reference.rows);
      expect(totalInterest).toBeCloseTo(reference.interest, 2);
      for (const [index, date, interest, principal, extra, balance] of reference.sample) {
        const row = rows[index];
        // pyloan leaves the cents of the rounding unpaid in the last payment of the linear loan
        const isRoundingLeft = index === reference.rows - 1 && balance > 0;
        expect([formatDay(row.day, 'gregorian'), row.interest, row.principal, row.extra, row.balance]).toEqual([
          date,
          interest,
          isRoundingLeft ? Number((principal + balance).toFixed(2)) : principal,
          extra,
          isRoundingLeft ? 0 : balance,
        ]);
      }
    });
  });

  describe('regular payments', () => {
    it('repays an annuity with equal payments', () => {
      const { rows, regularPayment, totalInterest, totalPaid, remainingBalance } = getSchedule(loan);

      expect(regularPayment).toBe(1199.1);
      expect(rows.slice(0, -1).every(({ payment }) => payment === 1199.1)).toBe(true);
      expect(Math.abs((rows.at(-1)?.payment ?? 0) - 1199.1)).toBeLessThan(2);
      expect(remainingBalance).toBe(0);
      expect(totalPaid).toBeCloseTo(200_000 + totalInterest, 2);
    });

    it('repays the same principal each time with a linear loan', () => {
      const { rows } = getSchedule({ ...loan, type: 'linear', amount: 1200, rate: 12, numberOfPayments: 12 });
      expect(rows.map(({ principal }) => principal)).toEqual(Array.from({ length: 12 }, () => 100));
      expect(rows.map(({ interest }) => interest)).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    });

    it('leaves the whole amount to repay at the end of an interest only loan', () => {
      const { rows, remainingBalance, totalPaid } = getSchedule({
        ...loan,
        type: 'interest-only',
        numberOfPayments: 24,
      });
      expect(rows.every(({ payment, principal }) => payment === 1000 && principal === 0)).toBe(true);
      expect({ remainingBalance, totalPaid }).toEqual({ remainingBalance: 200_000, totalPaid: 24_000 });
    });

    it('supports loans without interest', () => {
      const { regularPayment, totalInterest } = getSchedule({ ...loan, rate: 0, amount: 1200, numberOfPayments: 12 });
      expect({ regularPayment, totalInterest }).toEqual({ regularPayment: 100, totalInterest: 0 });
    });

    it('rounds to the smallest unit of the currency', () => {
      const { rows, remainingBalance } = getSchedule({
        ...loan,
        amount: 500_000_000,
        rate: 23,
        numberOfPayments: 36,
        decimals: 0,
      });
      expect(rows.every(({ payment, interest }) => Number.isInteger(payment) && Number.isInteger(interest))).toBe(true);
      expect(remainingBalance).toBe(0);
    });

    it('starts to repay after the interest only payments', () => {
      const { rows, remainingBalance } = getSchedule({ ...loan, numberOfPayments: 24, interestOnlyPayments: 6 });
      expect(rows.slice(0, 6).every(({ principal, payment }) => principal === 0 && payment === 1000)).toBe(true);
      expect(new Set(rows.slice(6, -1).map(({ payment }) => payment)).size).toBe(1);
      expect(remainingBalance).toBe(0);
    });
  });

  describe('dates', () => {
    const short = { ...loan, numberOfPayments: 4 };

    it('keeps the day of the month, or the last one of shorter months', () => {
      expect(dates({ ...short, startDay: day('2027-12-31') })).toEqual([
        '2028-01-31',
        '2028-02-29',
        '2028-03-31',
        '2028-04-30',
      ]);
      expect(dates({ ...short, paymentsPerYear: 4, firstPaymentDay: day('2026-03-01') })).toEqual([
        '2026-03-01',
        '2026-06-01',
        '2026-09-01',
        '2026-12-01',
      ]);
    });

    it('follows the months of the jalali calendar', () => {
      const jalali: Loan = { ...short, calendar: 'jalali', startDay: day('1405/10/09') };
      expect(dates(jalali)).toEqual(['1405/11/09', '1405/12/09', '1406/01/09', '1406/02/09']);
      expect(dates({ ...jalali, startDay: day('1404/11/30'), endOfMonth: true })).toEqual([
        '1404/12/29',
        '1405/01/31',
        '1405/02/31',
        '1405/03/31',
      ]);
    });

    it('charges the same interest each month in both calendars with 30-day months', () => {
      const amounts = (value: Loan) => getSchedule(value).rows.map(({ payment }) => payment);
      const jalali: Loan = { ...loan, numberOfPayments: 36, calendar: 'jalali', startDay: day('1405/01/31') };
      expect(amounts(jalali)).toEqual(amounts({ ...loan, numberOfPayments: 36, startDay: day('2026-01-31') }));
    });

    it.each([
      ['30E/360 ISDA', 30 / 360],
      ['30E/360', 28 / 360],
      ['A/365', 28 / 365],
      ['A/360', 28 / 360],
      ['A/A', 28 / 365],
    ] as const)('counts the days with %s', (dayCount, years) => {
      const { rows } = getSchedule({ ...loan, amount: 1e6, dayCount, startDay: day('2026-01-31'), endOfMonth: true });
      expect(rows[0].interest).toBeCloseTo(1e6 * 0.06 * years, 2);
    });

    it('uses the leap years of the calendar', () => {
      const firstInterest = (calendar: Loan['calendar'], start: string) =>
        getSchedule({
          ...loan,
          amount: 366 * 365 * 100,
          rate: 1,
          dayCount: 'A/A',
          calendar,
          startDay: day(start),
          paymentsPerYear: 1,
        }).rows[0].interest;
      expect(firstInterest('gregorian', '2027-06-01')).toBe(366 * 365); // 366 days until 2028-06-01, of a 366-day year
      expect(firstInterest('jalali', '1402/06/01')).toBe(365 * 365); // 365 days until 1403/06/01, of a 366-day year
    });

    it('reads dates of both calendars', () => {
      expect(parseDay('1405/10/09')).toBe(parseDay('2026-12-30'));
      expect(parseDay('۱۴۰۵-۱۰-۰۹')).toBe(parseDay('2026/12/30'));
      expect(calendars.gregorian.toParts(day('2026-12-30'))).toEqual({ year: 2026, month: 12, day: 30 });
      for (const invalid of ['', '2026-02-29', '1404/12/30', '2026-13-01', '2026-12/30', '0900-01-01', 'today']) {
        expect(parseDay(invalid), invalid).toBeUndefined();
      }
    });
  });

  describe('extra payments', () => {
    const base = getSchedule(loan);
    const extraPayments = [{ amount: 20_000, firstDay: day('2027-01-15'), paymentsPerYear: 0 as const }];

    it('ends the loan sooner with the same payment', () => {
      const result = getSchedule({ ...loan, extraPayments });
      expect(result.regularPayment).toBe(base.regularPayment);
      expect(result.numberOfPayments).toBeLessThan(base.numberOfPayments);
      expect(result.totalInterest).toBeLessThan(base.totalInterest);
      expect({ extra: result.totalExtra, left: result.remainingBalance }).toEqual({ extra: 20_000, left: 0 });
    });

    it('or lowers the next payments, with the same end', () => {
      const { rows, numberOfPayments, remainingBalance } = getSchedule({
        ...loan,
        extraPayments,
        extraPaymentEffect: 'lower-payment',
      });
      expect(numberOfPayments).toBe(360);
      expect(remainingBalance).toBe(0);
      expect(rows[11]).toMatchObject({ extra: 20_000, payment: 1199.1 });
      expect(new Set(rows.slice(12, -1).map(({ payment }) => payment)).size).toBe(1);
      expect(rows[12].payment).toBeLessThan(1199.1);
      expect(Math.abs((rows.at(-1)?.payment ?? 0) - rows[12].payment)).toBeLessThan(2);
    });

    it.each(['shorter-term', 'lower-payment'] as const)(
      'splits the interest of the month they fall in (%s)',
      (extraPaymentEffect) => {
        const { rows } = getSchedule({
          ...loan,
          dayCount: 'A/365',
          extraPayments: [{ amount: 50_000, firstDay: day('2026-01-25'), paymentsPerYear: 0 }],
          extraPaymentEffect,
        });
        expect(rows[0]).toMatchObject({ extra: 50_000, payment: 0, balance: 150_000 });
        expect(rows[0].number).toBeUndefined();
        expect(rows[1].interest).toBeCloseTo((200_000 * 0.06 * 10 + 150_000 * 0.06 * 21) / 365, 1);
      },
    );

    it('repeats them until the loan ends, and never pays too much', () => {
      const { rows, totalExtra, remainingBalance } = getSchedule({
        ...loan,
        extraPayments: [{ amount: 30_000, firstDay: day('2026-06-20'), paymentsPerYear: 1 }],
      });
      expect(remainingBalance).toBe(0);
      expect(rows.filter(({ extra }) => extra > 0).length).toBeGreaterThan(4);
      expect(rows.reduce((total, { principal }) => total + principal, 0) + totalExtra).toBeCloseTo(200_000, 2);
    });

    it('ignores the ones outside the loan', () => {
      const outside = ['2026-01-15', '2020-01-01', '2070-01-01'].map((date) => ({
        amount: 1,
        firstDay: day(date),
        paymentsPerYear: 0 as const,
      }));
      expect(getSchedule({ ...loan, extraPayments: outside })).toEqual(base);
    });
  });

  describe('finding the other values', () => {
    it('finds the amount, the duration and the rate from the payment', () => {
      expect(solveAmount(loan, 1199.1)).toBeCloseTo(200_000, -1);
      expect(solveNumberOfPayments(loan, 1199.11)).toBe(360);
      expect(solveNumberOfPayments(loan, 2000)).toBe(139);
      expect(solveRate(loan, 1199.1)).toBeCloseTo(6, 3);
      expect(solveRate(loan, 200_000 / 360)).toBeCloseTo(0, 3);
    });

    it('tells when there is none', () => {
      expect(solveNumberOfPayments(loan, 1000)).toBeUndefined(); // only covers the interest
      expect(solveRate(loan, 500)).toBeUndefined(); // does not even cover the amount
    });
  });

  describe('getEffectiveRate', () => {
    const year: Loan = { ...loan, amount: 10_000, rate: 12, numberOfPayments: 12 };

    it('compounds the interest of the year', () => {
      expect(getEffectiveRate({ ...year, numberOfPayments: 1, paymentsPerYear: 1 })).toBeCloseTo(12, 6);
      // 1.01 ** 12 is 1.1268 with equal months, the actual ones make a small difference
      expect(getEffectiveRate(year)).toBeCloseTo(12.74, 2);
      expect(getEffectiveRate({ ...year, rate: 0 })).toBeCloseTo(0, 6);
      expect(getEffectiveRate({ ...year, type: 'interest-only' })).toBeCloseTo(12.7, 1);
    });

    it('includes the fees', () => {
      expect(getEffectiveRate({ ...year, upfrontFee: 200 })).toBeGreaterThan(16);
      expect(getEffectiveRate({ ...year, rate: 0, paymentFee: 10 })).toBeGreaterThan(2);
      expect(getEffectiveRate({ ...year, upfrontFee: 10_000 })).toBeUndefined();
      expect(getSchedule({ ...year, upfrontFee: 200, paymentFee: 10 }).totalFees).toBe(320);
    });
  });

  describe('export', () => {
    it('adds up each year of the calendar', () => {
      const { rows, totalInterest } = getSchedule({ ...loan, numberOfPayments: 24, startDay: day('2026-06-15') });
      const years = groupByYear(rows, 'gregorian');

      expect(years.map(({ year }) => year)).toEqual([2026, 2027, 2028]);
      expect(years[0].balance).toBe(rows[5].balance);
      expect(years.reduce((total, { interest }) => total + interest, 0)).toBeCloseTo(totalInterest, 2);
      expect(groupByYear(rows, 'jalali').map(({ year }) => year)).toEqual([1405, 1406, 1407]);
    });

    it('writes standard CSV', () => {
      const table = [
        ['Date', 'Extra, "all"'],
        ['2026-01-01', 1.5],
      ];
      expect(toCsv(table)).toBe('Date,"Extra, ""all"""\n2026-01-01,1.5');
    });
  });
});

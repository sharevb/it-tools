import { describe, expect, it } from 'vitest';
import { addToDate } from './date-duration-calculator.service';

describe('date-duration-calculator', () => {
  describe('addToDate', () => {
    it('compute right values', () => {
      expect(addToDate(new Date('2024-08-15T07:21:46Z'), '+1d 1m 20s')).to.deep.eq({
        date: new Date('2024-08-16T07:23:06.000Z'),
        durationPretty: '1d 1m 20s',
        durationSeconds: 86480,
        errors: [],
      });
    });
    it('add calendar months and years', () => {
      const add = (date: string, durations: string) => addToDate(new Date(date), durations).date.toISOString();

      expect(add('2027-01-15T10:00:00Z', '1 month')).to.eq('2027-02-15T10:00:00.000Z');
      expect(add('2027-01-15T10:00:00Z', '1y 2mo 3d')).to.eq('2028-03-18T10:00:00.000Z');
      expect(add('2027-01-15T10:00:00Z', 'P1Y2M10DT2H30M')).to.eq('2028-03-25T12:30:00.000Z');
      expect(add('2027-01-15T10:00:00Z', '1.5 years')).to.eq('2028-07-15T10:00:00.000Z');
      expect(add('2027-01-15T10:00:00Z', '1yr 2mths')).to.eq('2028-03-15T10:00:00.000Z');
      expect(add('2027-01-15T10:00:00Z', '2 months 1us')).to.eq('2027-03-15T10:00:00.000Z');
      // several lines, with signs
      expect(add('2027-01-15T10:00:00Z', '-1 month')).to.eq('2026-12-15T10:00:00.000Z');
      expect(add('2027-01-15T10:00:00Z', 'P1M\n+1 month\n-2h')).to.eq('2027-03-15T08:00:00.000Z');
      // no such day in the month: the last one
      expect(add('2027-01-31T10:00:00Z', '1 month')).to.eq('2027-02-28T10:00:00.000Z');
      expect(add('2028-02-29T10:00:00Z', '1 year')).to.eq('2029-02-28T10:00:00.000Z');
      // what is not a whole month keeps the average length
      expect(add('2027-01-15T00:00:00Z', '1 month 0.5 month')).to.eq('2027-03-02T05:15:00.000Z');
    });
    it('give the duration up to the result date', () => {
      expect(addToDate(new Date('2027-01-31T10:00:00Z'), '1 month')).to.deep.eq({
        date: new Date('2027-02-28T10:00:00.000Z'),
        durationPretty: '28d',
        durationSeconds: 2419200,
        errors: [],
      });
    });
  });
});

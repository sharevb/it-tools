import { describe, expect, it } from 'vitest';
import {
  extractBitField,
  formatBitFieldBinary,
  getBitCoverage,
  getBitFieldLabel,
  getDisplayedBitCount,
  getOverlappingFields,
  parseBitPositions,
  removeBitPositionToken,
  toggleBitPosition,
  toggleBitRange,
  tokenizeBitPositions,
} from './bit-fields.model';

const fieldsOf = (text: string) => parseBitPositions(text).fields.map(({ lo, hi }) => [lo, hi]);
const ignoredOf = (text: string) => parseBitPositions(text).ignored;

describe('bit-fields', () => {
  describe('tokenizeBitPositions', () => {
    it('splits on commas, semicolons and whitespace', () => {
      expect(tokenizeBitPositions('2, 5;12  4-7')).toEqual(['2', '5', '12', '4-7']);
      expect(tokenizeBitPositions('2,,5,')).toEqual(['2', '5']);
      expect(tokenizeBitPositions('   ')).toEqual([]);
    });

    it('joins ranges written with spaces or with dash variants', () => {
      expect(tokenizeBitPositions('4 - 7, 7 : 4, 0 .. 3')).toEqual(['4-7', '7:4', '0..3']);
      expect(tokenizeBitPositions('4–7, 4—7, −2')).toEqual(['4-7', '4-7', '-2']);
    });

    it('keeps a space-separated negative number apart', () => {
      expect(tokenizeBitPositions('2 -3')).toEqual(['2', '-3']);
    });
  });

  describe('parseBitPositions', () => {
    it('parses single bits and ranges in any order', () => {
      expect(fieldsOf('2, 12, 4-7, 7:4, 0..3, 4-4')).toEqual([
        [2, 2],
        [12, 12],
        [4, 7],
        [0, 3],
        [4, 4],
      ]);
      expect(fieldsOf('007')).toEqual([[7, 7]]);
    });

    it('keeps the index of the token each field comes from', () => {
      expect(parseBitPositions('x, 3, 4-5').fields.map(({ tokenIndex }) => tokenIndex)).toEqual([1, 2]);
    });

    it('ignores and reports negative positions', () => {
      expect(fieldsOf('2, -3, 5')).toEqual([
        [2, 2],
        [5, 5],
      ]);
      expect(ignoredOf('2, -3, 5')).toEqual([{ token: '-3', reason: 'negative' }]);
      expect(ignoredOf('−2')).toEqual([{ token: '-2', reason: 'negative' }]);
      expect(ignoredOf('4--7')).toEqual([{ token: '4--7', reason: 'negative' }]);
    });

    it('ignores and reports invalid tokens', () => {
      for (const token of ['2.5', 'abc', '0x10', '3-', '-', '3-1-2']) {
        expect(ignoredOf(token)).toEqual([{ token, reason: 'invalid' }]);
      }
    });

    it('ignores and reports positions above the maximum', () => {
      expect(ignoredOf('5000')).toEqual([{ token: '5000', reason: 'too-large' }]);
      expect(ignoredOf('99999999999999999999')).toEqual([{ token: '99999999999999999999', reason: 'too-large' }]);
      expect(fieldsOf('4095')).toEqual([[4095, 4095]]);
      expect(ignoredOf('16')).toEqual([]);
      expect(parseBitPositions('16', { maxBitPosition: 15 }).ignored).toEqual([{ token: '16', reason: 'too-large' }]);
    });

    it('ignores and reports exact duplicates', () => {
      expect(fieldsOf('2, 2, 02')).toEqual([[2, 2]]);
      expect(ignoredOf('2, 2, 02')).toEqual([
        { token: '2', reason: 'duplicate' },
        { token: '02', reason: 'duplicate' },
      ]);
      expect(ignoredOf('7:4, 4-7')).toEqual([{ token: '4-7', reason: 'duplicate' }]);
    });
  });

  describe('extractBitField', () => {
    it('extracts single bits and fields', () => {
      expect(extractBitField(0x1234n, { lo: 2, hi: 2 })).toEqual(1n);
      expect(extractBitField(0x1234n, { lo: 3, hi: 3 })).toEqual(0n);
      expect(extractBitField(0x1234n, { lo: 4, hi: 7 })).toEqual(3n);
      expect(extractBitField(0x1234n, { lo: 12, hi: 15 })).toEqual(1n);
    });

    it('returns 0 for bits above the value', () => {
      expect(extractBitField(0xffn, { lo: 300, hi: 300 })).toEqual(0n);
    });

    it('works on numbers wider than 64 bits', () => {
      const value = BigInt('0xDEADBEEFCAFEBABE0123456789ABCDEF');
      expect(extractBitField(value, { lo: 120, hi: 127 })).toEqual(0xden);
      expect(extractBitField(value, { lo: 0, hi: 7 })).toEqual(0xefn);
    });
  });

  describe('formatBitFieldBinary', () => {
    it('pads the binary value to the field width', () => {
      expect(formatBitFieldBinary(0x1234n, { lo: 4, hi: 7 })).toEqual('0011');
      expect(formatBitFieldBinary(0n, { lo: 0, hi: 7 })).toEqual('00000000');
      expect(formatBitFieldBinary(0x1234n, { lo: 2, hi: 2 })).toEqual('1');
    });
  });

  describe('getBitFieldLabel', () => {
    it('names single bits and fields', () => {
      expect(getBitFieldLabel({ lo: 5, hi: 5 })).toEqual('bit 5');
      expect(getBitFieldLabel({ lo: 4, hi: 7 })).toEqual('bits 7..4');
    });
  });

  describe('getBitCoverage and getOverlappingFields', () => {
    const { fields } = parseBitPositions('2, 12, 4-7, 5, 3-10');

    it('counts how many fields contain each bit', () => {
      const coverage = getBitCoverage(fields);
      expect(coverage.get(5)).toEqual([2, 3, 4]);
      expect(coverage.get(2)).toEqual([0]);
      expect(coverage.get(0)).toBeUndefined();
    });

    it('lists the fields sharing bits with a field', () => {
      expect(getOverlappingFields(fields, 2)).toEqual([3, 4]);
      expect(getOverlappingFields(fields, 0)).toEqual([]);
    });
  });

  describe('getDisplayedBitCount', () => {
    it('rounds up to whole bytes, covering the value and the selected bits', () => {
      expect(getDisplayedBitCount(0n, [])).toEqual(8);
      expect(getDisplayedBitCount(0x1234n, [])).toEqual(16);
      expect(getDisplayedBitCount(0xffn, parseBitPositions('20').fields)).toEqual(24);
    });
  });

  describe('editing helpers', () => {
    it('toggles single bits', () => {
      expect(toggleBitPosition('2, 4-7', 5)).toEqual('2, 4-7, 5');
      expect(toggleBitPosition('2, 4-7, 5', 5)).toEqual('2, 4-7');
      expect(toggleBitPosition('', 0)).toEqual('0');
    });

    it('keeps invalid tokens when editing', () => {
      expect(toggleBitPosition('-3, 2, 4-7', 2)).toEqual('-3, 4-7');
      expect(removeBitPositionToken('-3, 2, 4-7', 2)).toEqual('-3, 2');
    });

    it('toggles ranges in either direction', () => {
      expect(toggleBitRange('2', 11, 8)).toEqual('2, 8-11');
      expect(toggleBitRange('2, 8-11', 8, 11)).toEqual('2');
      expect(toggleBitRange('2, 11:8', 11, 8)).toEqual('2');
      expect(toggleBitRange('2', 3, 3)).toEqual('2, 3');
    });

    it('replaces the start bit of a Shift+click selection', () => {
      expect(toggleBitRange('2, 15', 15, 13, { replaceBit: 15 })).toEqual('2, 13-15');
    });
  });
});

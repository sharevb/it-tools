import { describe, expect, it } from 'vitest';
import { convertArrayToCsv, getHeaders } from './json-to-csv.service';

describe('json-to-csv service', () => {
  describe('getHeaders', () => {
    it('extracts all the keys from the array of nested objects', () => {
      expect(
        getHeaders({
          array: [
            { a: { c: 1, d: 1 }, b: 2 },
            { a: 3, c: 4 },
          ],
        }),
      ).toEqual(['a.c', 'a.d', 'b', 'a', 'c']);
    });

    it('extracts all the keys from the array of objects', () => {
      expect(
        getHeaders({
          array: [
            { a: 1, b: 2 },
            { a: 3, c: 4 },
          ],
        }),
      ).toEqual(['a', 'b', 'c']);
    });

    it('returns an empty array if the array is empty', () => {
      expect(getHeaders({ array: [] })).toEqual([]);
    });
  });

  describe('convertArrayToCsv', () => {
    it('converts an array of objects to a CSV string', () => {
      const array = [
        { a: 1, b: 2 },
        { a: 3, b: 4 },
      ];

      expect(convertArrayToCsv({ arrayOrObject: array })).toMatchInlineSnapshot(`
        "a,b
        1,2
        3,4"
      `);
    });

    it('converts an array of objects with different keys to a CSV string', () => {
      const array = [
        { a: 1, b: 2 },
        { a: 3, c: 4 },
      ];

      expect(convertArrayToCsv({ arrayOrObject: array })).toMatchInlineSnapshot(`
        "a,b,c
        1,2,
        3,,4"
      `);
    });

    it('when a value is null, it is converted to the string "null"', () => {
      const array = [{ a: null, b: 2 }];

      expect(convertArrayToCsv({ arrayOrObject: array })).toMatchInlineSnapshot(`
        "a,b
        null,2"
      `);
    });

    it('when a value is undefined, it is converted to an empty string', () => {
      const array = [{ a: undefined, b: 2 }, { b: 3 }];

      expect(convertArrayToCsv({ arrayOrObject: array })).toMatchInlineSnapshot(`
        "a,b
        ,2
        ,3"
      `);
    });

    it('when a value contains a comma, it is wrapped in double quotes', () => {
      const array = [{ a: 'hello, world', b: 2 }];

      expect(convertArrayToCsv({ arrayOrObject: array })).toBe('a,b\n"hello, world",2');
    });

    it('quotes header names without changing the keys used to read each row', () => {
      const array = [{ 'last, first': 'Doe, Jane', 'say "hi"': 2 }];

      expect(convertArrayToCsv({ arrayOrObject: array })).toBe('"last, first","say ""hi"""\n"Doe, Jane",2');
    });

    it('preserves embedded line breaks in headers and values', () => {
      const array = [{ 'line\nbreak': 'one\r\ntwo', b: 'three\rfour' }];

      expect(convertArrayToCsv({ arrayOrObject: array })).toBe('"line\nbreak",b\n"one\r\ntwo","three\rfour"');
    });

    it('when a value contains a double quote, it is escaped with another double quote', () => {
      const array = [{ a: 'hello "world"', b: 2 }];

      expect(convertArrayToCsv({ arrayOrObject: array })).toMatchInlineSnapshot(`
        "a,b
        "hello ""world""",2"
      `);
    });

    it('converts an array of nested objects to a CSV string', () => {
      const array = [
        { a: { c: 1, d: 1 }, b: 2 },
        { a: 3, c: 4 },
      ];

      expect(convertArrayToCsv({ arrayOrObject: array })).toMatchInlineSnapshot(`
        "a.c,a.d,b,a,c
        1,1,2,,
        ,,,3,4"
      `);
    });

    it('converts an object to a CSV string', () => {
      const obj = { a: { c: 1, d: 1 }, b: 2 };

      expect(convertArrayToCsv({ arrayOrObject: obj })).toMatchInlineSnapshot(`
        "a.c,a.d,b
        1,1,2"
      `);
    });
  });

  describe('lists', () => {
    it('keeps a list as JSON, so it can be told apart from text with commas', () => {
      expect(convertArrayToCsv({ arrayOrObject: [{ a: [1, 'x'], b: '1,x', c: [{ d: 1 }] }] })).toBe(
        'a,b,c\n"[1,""x""]","1,x","[{""d"":1}]"',
      );
    });
  });
});

import { describe, expect, it } from 'vitest';
import { convertCsvToArray, getHeaders } from './csv-to-json.service';
import '@/utils/json5-bignum';

describe('csv-to-json service', () => {
  describe('getHeaders', () => {
    it('extracts all the keys from the first line of the CSV', () => {
      expect(getHeaders('a,b,c\n1,2,3\n4,5,6', ',')).toEqual(['a', 'b', 'c']);
    });

    it('returns an empty array if the CSV is empty', () => {
      expect(getHeaders('', ',')).toEqual([]);
    });

    it('decodes quoted headers', () => {
      expect(getHeaders('"name","City, Country","The ""best""","two\nlines"\n1,2,3,4', ',')).toEqual([
        'name',
        'City, Country',
        'The "best"',
        'two\nlines',
      ]);
    });

    it('decodes backslash-escaped quotes in quoted headers and leaves other backslashes alone', () => {
      expect(getHeaders(String.raw`"5\" pipe","dir\name",dir\name`, ',')).toEqual([
        '5" pipe',
        'dir\\name',
        'dir\\name',
      ]);
    });
  });

  describe('convertCsvToArray', () => {
    it('detects and converts with different separators', () => {
      const res = [
        { a: '1', b: '2' },
        { a: '3', b: '4' },
      ];

      expect(convertCsvToArray('a,b\n1,2\n3,4')).toEqual(res);
      expect(convertCsvToArray('a;b\n1;2\n3;4')).toEqual(res);
      expect(convertCsvToArray('a\tb\n1\t2\n3\t4')).toEqual(res);
      expect(convertCsvToArray('a|b\n1|2\n3|4')).toEqual(res);
    });

    it('converts a CSV string to an array of objects', () => {
      const csv = 'a,b\n1,2\n3,4';

      expect(convertCsvToArray(csv)).toEqual([
        { a: '1', b: '2' },
        { a: '3', b: '4' },
      ]);
    });

    it('converts a CSV string to an array of typed objects', () => {
      const csv = 'a,b\n1,2\ntrue, false\ntruc, bidule';

      expect(convertCsvToArray(csv, true)).toEqual([
        { a: 1, b: 2 },
        { a: true, b: false },
        { a: 'truc', b: 'bidule' },
      ]);
    });

    it('converts a CSV string with different keys to an array of objects', () => {
      const csv = 'a,b,c\n1,2,\n3,,4';

      expect(convertCsvToArray(csv)).toEqual([
        { a: '1', b: '2', c: undefined },
        { a: '3', b: undefined, c: '4' },
      ]);
    });

    it('when a value is "null", it is converted to null', () => {
      const csv = 'a,b\nnull,2';

      expect(convertCsvToArray(csv)).toEqual([{ a: null, b: '2' }]);
    });

    it('when a value is empty, it is converted to undefined', () => {
      const csv = 'a,b\n,2\n,3';

      expect(convertCsvToArray(csv)).toEqual([
        { a: undefined, b: '2' },
        { a: undefined, b: '3' },
      ]);
    });

    it('when a value is wrapped in double quotes, the quotes are removed', () => {
      const csv = 'a,b\n"hello, world",2';

      expect(convertCsvToArray(csv)).toEqual([{ a: 'hello, world', b: '2' }]);
    });

    it.each([false, true])('decodes doubled quotes inside quoted fields with typed values %s', (typedValues) => {
      const csv = 'a,b\n"hello ""world"", again",2';

      expect(convertCsvToArray(csv, typedValues)).toEqual([{ a: 'hello "world", again', b: typedValues ? 2 : '2' }]);
    });

    it('decodes a quoted field containing only an escaped quote', () => {
      expect(convertCsvToArray('a,b\n"""",2')).toEqual([{ a: '"', b: '2' }]);
    });

    it('preserves consecutive backslash-escaped quotes in quoted fields', () => {
      const csv = 'a,b\n' + String.raw`"hello \"\"world\"\", again",2`;

      expect(convertCsvToArray(csv)).toEqual([{ a: 'hello ""world"", again', b: '2' }]);
    });

    it('when a value contains an escaped double quote, the escape character is removed', () => {
      const csv = 'a,b\nhello \\"world\\",2';

      expect(convertCsvToArray(csv)).toEqual([{ a: 'hello "world"', b: '2' }]);
    });

    it.each(['\n', '\r\n'])('keeps line breaks (%j) inside quoted fields', (eol) => {
      const csv = ['name,address', `"Ali","1 Main St${eol}${eol}Toronto"`, 'Sam,Ottawa'].join(eol);

      expect(convertCsvToArray(csv)).toEqual([
        { name: 'Ali', address: `1 Main St${eol}${eol}Toronto` },
        { name: 'Sam', address: 'Ottawa' },
      ]);
    });

    it.each([
      ['doubled quotes', '"say ""hi"",\nbye"', 'say "hi",\nbye'],
      ['backslashes', String.raw`"C:\dir,` + '\nD:"', 'C:\\dir,\nD:'],
      ['backslash-escaped quotes', String.raw`"say \"hi\" to,` + '\nAli"', 'say "hi" to,\nAli'],
      ['spaces around it', ' "x,\ny" ', 'x,\ny'],
    ])('keeps line breaks in a quoted field with %s', (_, field, expected) => {
      expect(convertCsvToArray(`a,b\n1,${field}\n2,z`)).toEqual([
        { a: '1', b: expected },
        { a: '2', b: 'z' },
      ]);
    });

    it('keeps columns aligned when a quoted header contains the delimiter', () => {
      expect(convertCsvToArray('"City, Country",Population\n"Paris, France",2')).toEqual([
        { 'City, Country': 'Paris, France', Population: '2' },
      ]);
    });

    it.each([
      ['a line break and other delimiters', '"a\n1, 2, 3";b\n1;2', { 'a\n1, 2, 3': '1', b: '2' }],
      ['a trailing backslash', String.raw`"dir\";"b"` + '\n1;2', { 'dir\\': '1', b: '2' }],
      ['nothing special', '"a"\t"b"\n1;5\t2', { a: '1;5', b: '2' }],
    ])('detects the delimiter when quoted headers contain %s', (_, csv, expected) => {
      expect(convertCsvToArray(csv)).toEqual([expected]);
    });

    it('detects tabs when the first header is empty', () => {
      expect(convertCsvToArray('\ta\n1\t2')).toEqual([{ '': '1', a: '2' }]);
    });

    it('ignores spaces around quoted fields', () => {
      expect(convertCsvToArray('a, "b, c" ,d\n1, "2, 3" ,4')).toEqual([{ a: '1', 'b, c': '2, 3', d: '4' }]);
    });

    it('ignores blank lines', () => {
      expect(convertCsvToArray('\na;b\r\n1;2\r\n\r\n3;4\r\n')).toEqual([
        { a: '1', b: '2' },
        { a: '3', b: '4' },
      ]);
      expect(convertCsvToArray('name\nAli\n\nSam\n')).toEqual([{ name: 'Ali' }, { name: 'Sam' }]);
    });

    it('keeps empty fields next to quoted fields in tab separated values', () => {
      expect(convertCsvToArray('a\tb\tc\n"1"\t\t3\n\t"2"\t3')).toEqual([
        { a: '1', b: undefined, c: '3' },
        { a: undefined, b: '2', c: '3' },
      ]);
    });

    it('does not join lines on quotes that do not wrap a field', () => {
      expect(convertCsvToArray('a,b\n5" pipe,1\n6" pipe,2\n"open,3\n"Big" pipe,4\n",5')).toEqual([
        { a: '5" pipe', b: '1' },
        { a: '6" pipe', b: '2' },
        { a: '"open', b: '3' },
        { a: '"Big" pipe', b: '4' },
        { a: '"', b: '5' },
      ]);
    });

    it('keeps delimiters between quotes in the middle of a field', () => {
      expect(convertCsvToArray('a,b\nGET "/x,y" 200,1\n"x, y" z,2')).toEqual([
        { a: 'GET "/x,y" 200', b: '1' },
        { a: '"x, y" z', b: '2' },
      ]);
    });

    it('does not pair a stray quote with a quote in another field', () => {
      expect(convertCsvToArray('5",6",c\n5" pipe,4",1\n5" pipe,1,"x, y"\nabout 5 ",1, "x, y"')).toEqual([
        { '5"': '5" pipe', '6"': '4"', c: '1' },
        { '5"': '5" pipe', '6"': '1', c: 'x, y' },
        { '5"': 'about 5 "', '6"': '1', c: 'x, y' },
      ]);
    });

    it('handles backslashes before quotes on several lines', () => {
      const csv = ['a,b', String.raw`"5\" pipe",1`, String.raw`"C:\dir\",2`, String.raw`"say \"hi\", ok",3`].join('\n');

      expect(convertCsvToArray(csv)).toEqual([
        { a: '5" pipe', b: '1' },
        { a: 'C:\\dir\\', b: '2' },
        { a: 'say "hi", ok', b: '3' },
      ]);
    });
  });
});

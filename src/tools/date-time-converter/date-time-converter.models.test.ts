import { describe, expect, test } from 'vitest';
import {
  dateToExcelFormat,
  dateToLDAPTimestamp,
  dateToWin32FileTime,
  excelFormatToDate,
  fromJSDate,
  fromTimestamp,
  isExcelFormat,
  isISO8601DateTimeString,
  isISO9075DateString,
  isJSDate,
  isLDAPTimestamp,
  isMongoObjectId,
  isRFC3339DateString,
  isRFC7231DateString,
  isTimestamp,
  isTimestampMicroSeconds,
  isUTCDateString,
  isUnixTimestamp,
  isWin32FileTime,
  lDAPTimestampToDate,
  toJSDate,
  win32FileTimeToUnix,
  dateToJalali,
  isJalaliDateString,
  isPartialJalaliDateString,
  jalaliToDate,
} from './date-time-converter.models';

describe('date-time-converter models', () => {
  describe('isISO8601DateTimeString', () => {
    test('should return true for valid ISO 8601 date strings', () => {
      expect(isISO8601DateTimeString('2021-01-01T00:00:00.000Z')).toBe(true);
      expect(isISO8601DateTimeString('2023-04-12T14:56:00+01:00')).toBe(true);
      expect(isISO8601DateTimeString('20230412T145600+0100')).toBe(true);
      expect(isISO8601DateTimeString('20230412T145600Z')).toBe(true);
      expect(isISO8601DateTimeString('2016-02-01')).toBe(true);
      expect(isISO8601DateTimeString('2016')).toBe(true);
    });

    test('should return false for invalid ISO 8601 date strings', () => {
      expect(isISO8601DateTimeString()).toBe(false);
      expect(isISO8601DateTimeString('')).toBe(false);
      expect(isISO8601DateTimeString('qsdqsd')).toBe(false);
      expect(isISO8601DateTimeString('2016-02-01-')).toBe(false);
      expect(isISO8601DateTimeString('2021-01-01T00:00:00.')).toBe(false);
    });
  });

  describe('isISO9075DateString', () => {
    test('should return true for valid ISO 9075 date strings', () => {
      expect(isISO9075DateString('2022-01-01 12:00:00Z')).toBe(true);
      expect(isISO9075DateString('2022-01-01 12:00:00.123456Z')).toBe(true);
      expect(isISO9075DateString('2022-01-01 12:00:00+01:00')).toBe(true);
      expect(isISO9075DateString('2022-01-01 12:00:00-05:00')).toBe(true);
    });

    test('should return false for invalid ISO 9075 date strings', () => {
      expect(isISO9075DateString('2022/01/01T12:00:00Z')).toBe(false);
      expect(isISO9075DateString('2022-01-01 12:00:00.123456789Z')).toBe(false);
      expect(isISO9075DateString('2022-01-01 12:00:00+1:00')).toBe(false);
      expect(isISO9075DateString('2022-01-01 12:00:00-05:')).toBe(false);
      expect(isISO9075DateString('2022-01-01 12:00:00-05:00:00')).toBe(false);
      expect(isISO9075DateString('2022-01-01')).toBe(false);
      expect(isISO9075DateString('12:00:00Z')).toBe(false);
      expect(isISO9075DateString('2022-01-01T12:00:00Zfoo')).toBe(false);
    });
  });

  describe('isRFC3339DateString', () => {
    test('should return true for valid RFC 3339 date strings', () => {
      expect(isRFC3339DateString('2022-01-01T12:00:00Z')).toBe(true);
      expect(isRFC3339DateString('2022-01-01T12:00:00.123456789Z')).toBe(true);
      expect(isRFC3339DateString('2022-01-01T12:00:00.123456789+01:00')).toBe(true);
      expect(isRFC3339DateString('2022-01-01T12:00:00-05:00')).toBe(true);
    });

    test('should return false for invalid RFC 3339 date strings', () => {
      expect(isRFC3339DateString('2022/01/01T12:00:00Z')).toBe(false);
      expect(isRFC3339DateString('2022-01-01T12:00:00.123456789+1:00')).toBe(false);
      expect(isRFC3339DateString('2022-01-01T12:00:00-05:')).toBe(false);
      expect(isRFC3339DateString('2022-01-01T12:00:00-05:00:00')).toBe(false);
      expect(isRFC3339DateString('2022-01-01')).toBe(false);
      expect(isRFC3339DateString('12:00:00Z')).toBe(false);
      expect(isRFC3339DateString('2022-01-01T12:00:00Zfoo')).toBe(false);
    });
  });

  describe('isRFC7231DateString', () => {
    test('should return true for valid RFC 7231 date strings', () => {
      expect(isRFC7231DateString('Sun, 06 Nov 1994 08:49:37 GMT')).toBe(true);
      expect(isRFC7231DateString('Tue, 22 Apr 2014 07:00:00 GMT')).toBe(true);
    });

    test('should return false for invalid RFC 7231 date strings', () => {
      expect(isRFC7231DateString('06 Nov 1994 08:49:37 GMT')).toBe(false);
      expect(isRFC7231DateString('Sun, 06 Nov 94 08:49:37 GMT')).toBe(false);
      expect(isRFC7231DateString('Sun, 06 Nov 1994 8:49:37 GMT')).toBe(false);
      expect(isRFC7231DateString('Sun, 06 Nov 1994 08:49:37 GMT-0500')).toBe(false);
      expect(isRFC7231DateString('Sun, 06 November 1994 08:49:37 GMT')).toBe(false);
      expect(isRFC7231DateString('Sunday, 06 Nov 1994 08:49:37 GMT')).toBe(false);
      expect(isRFC7231DateString('06 Nov 1994')).toBe(false);
    });
  });

  describe('isUnixTimestamp', () => {
    test('should return true for valid Unix timestamps', () => {
      expect(isUnixTimestamp('1649789394')).toBe(true);
      expect(isUnixTimestamp('1234567890')).toBe(true);
      expect(isUnixTimestamp('0')).toBe(true);
    });

    test('should return false for invalid Unix timestamps', () => {
      expect(isUnixTimestamp('foo')).toBe(false);
      expect(isUnixTimestamp('')).toBe(false);
    });
  });

  describe('isWin32FileTime', () => {
    test('should return true for valid Win32 file time', () => {
      expect(isWin32FileTime('131461446367662144')).toBe(true);
    });

    test('should return false for invalid Win32 file time', () => {
      expect(isWin32FileTime('92233720368547758071')).toBe(false); // too big
      expect(isWin32FileTime('foo')).toBe(false);
      expect(isWin32FileTime('')).toBe(false);
    });
  });

  describe('isLDAPTimestamp', () => {
    test('should return true for valid LDAP timestamps', () => {
      expect(isLDAPTimestamp('20250309122345Z')).toBe(true);
    });

    test('should return false for invalid LDAP timestamps', () => {
      expect(isLDAPTimestamp('foo')).toBe(false);
      expect(isLDAPTimestamp('')).toBe(false);
    });
  });

  describe('isTimestamp', () => {
    test('should return true for valid Unix timestamps in milliseconds', () => {
      expect(isTimestamp('1649792026123')).toBe(true);
      expect(isTimestamp('1234567890000')).toBe(true);
      expect(isTimestamp('0')).toBe(true);
    });

    test('should return false for invalid Unix timestamps in milliseconds', () => {
      expect(isTimestamp('foo')).toBe(false);
      expect(isTimestamp('')).toBe(false);
    });

    test('should return true for valid Unix timestamps in microseconds', () => {
      expect(isTimestamp('1701227351995845')).toBe(true);
    });

    test('should return false for invalid Unix timestamps in microseconds', () => {
      expect(isTimestamp('170122735199584')).toBe(false);
      expect(isTimestamp('17012273519958')).toBe(false);
    });
  });

  describe('isTimestampMicroSeconds', () => {
    test('should return true for valid Unix timestamps in microseconds', () => {
      expect(isTimestampMicroSeconds('1649792026123123')).toBe(true);
      expect(isTimestampMicroSeconds('1701227351995845')).toBe(true);
    });

    test('should return false for invalid Unix timestamps in microseconds', () => {
      expect(isTimestampMicroSeconds('foo')).toBe(false);
      expect(isTimestampMicroSeconds('')).toBe(false);
    });

    test('should return false for invalid Unix timestamps not in microseconds', () => {
      expect(isTimestampMicroSeconds('170122735199584')).toBe(false);
      expect(isTimestampMicroSeconds('17012273519958')).toBe(false);
    });
  });

  describe('fromTimestamp', () => {
    test('should return valid Date for valid Unix timestamps in microseconds', () => {
      expect(fromTimestamp('1649792026123123').toString()).toBe(new Date(1649792026123).toString());
      expect(fromTimestamp('1701227351995845').toString()).toBe(new Date(1701227351995).toString());
      expect(fromTimestamp('0').toString()).toBe(new Date(0).toString());
    });

    test('should return Date(0) for invalid Unix timestamps not in microseconds', () => {
      expect(fromTimestamp('170122735199584').toString()).toBe(new Date(0).toString());
      expect(fromTimestamp('17012273519958').toString()).toBe(new Date(0).toString());
    });
  });

  describe('isUTCDateString', () => {
    test('should return true for valid UTC date strings', () => {
      expect(isUTCDateString('Sun, 06 Nov 1994 08:49:37 GMT')).toBe(true);
      expect(isUTCDateString('Tue, 22 Apr 2014 07:00:00 GMT')).toBe(true);
    });

    test('should return false for invalid UTC date strings', () => {
      expect(isUTCDateString('06 Nov 1994 08:49:37 GMT')).toBe(false);
      expect(isUTCDateString('16497920261')).toBe(false);
      expect(isUTCDateString('foo')).toBe(false);
      expect(isUTCDateString('')).toBe(false);
    });
  });

  describe('isMongoObjectId', () => {
    test('should return true for valid Mongo ObjectIds', () => {
      expect(isMongoObjectId('507f1f77bcf86cd799439011')).toBe(true);
      expect(isMongoObjectId('507f1f77bcf86cd799439012')).toBe(true);
    });

    test('should return false for invalid Mongo ObjectIds', () => {
      expect(isMongoObjectId('507f1f77bcf86cd79943901')).toBe(false);
      expect(isMongoObjectId('507f1f77bcf86cd79943901z')).toBe(false);
      expect(isMongoObjectId('foo')).toBe(false);
      expect(isMongoObjectId('')).toBe(false);
    });
  });

  describe('isExcelFormat', () => {
    test('an Excel format string is a floating number that can be negative', () => {
      expect(isExcelFormat('0')).toBe(true);
      expect(isExcelFormat('1')).toBe(true);
      expect(isExcelFormat('1.1')).toBe(true);
      expect(isExcelFormat('-1.1')).toBe(true);
      expect(isExcelFormat('-1')).toBe(true);

      expect(isExcelFormat('')).toBe(false);
      expect(isExcelFormat('foo')).toBe(false);
      expect(isExcelFormat('1.1.1')).toBe(false);
    });
  });

  describe('dateToExcelFormat', () => {
    test('a date in Excel format is the number of days since 01/01/1900', () => {
      expect(dateToExcelFormat(new Date('2016-05-20T00:00:00.000Z'))).toBe('42510');
      expect(dateToExcelFormat(new Date('2016-05-20T12:00:00.000Z'))).toBe('42510.5');
      expect(dateToExcelFormat(new Date('2023-10-31T09:26:06.421Z'))).toBe('45230.39312987268');
      expect(dateToExcelFormat(new Date('1970-01-01T00:00:00.000Z'))).toBe('25569');
      expect(dateToExcelFormat(new Date('1800-01-01T00:00:00.000Z'))).toBe('-36522');
    });
  });

  describe('excelFormatToDate', () => {
    test('a date in Excel format is the number of days since 01/01/1900', () => {
      expect(excelFormatToDate('0')).toEqual(new Date('1899-12-30T00:00:00.000Z'));
      expect(excelFormatToDate('1')).toEqual(new Date('1899-12-31T00:00:00.000Z'));
      expect(excelFormatToDate('2')).toEqual(new Date('1900-01-01T00:00:00.000Z'));
      expect(excelFormatToDate('4242.4242')).toEqual(new Date('1911-08-12T10:10:50.880Z'));
      expect(excelFormatToDate('42738.22626859954')).toEqual(new Date('2017-01-03T05:25:49.607Z'));
      expect(excelFormatToDate('-1000')).toEqual(new Date('1897-04-04T00:00:00.000Z'));
    });
  });

  describe('isJSDate', () => {
    test('a JS date is a new Date()', () => {
      expect(isJSDate('new Date(2000, 0)')).toBe(true);
      expect(isJSDate('new Date(2000, 0, 1, 12, 12)')).toBe(true);
      expect(isJSDate('new Date(2000, 0, 1, 12, 12, 12)')).toBe(true);
      expect(isJSDate('new Date(2000, 0, 1, 12, 12, 12, 1)')).toBe(true);

      expect(isJSDate('new Date(2000)')).toBe(false);
      expect(isJSDate('')).toBe(false);
      expect(isJSDate('foo')).toBe(false);
      expect(isJSDate('1.1.1')).toBe(false);
    });
  });

  describe('fromJSDate', () => {
    test('convert a JS new Date() to date', () => {
      expect(fromJSDate('new Date(2000, 0)')).toEqual(new Date(2000, 0));
      expect(fromJSDate('new Date(2000, 0, 1, 12, 12)')).toEqual(new Date(2000, 0, 1, 12, 12));
      expect(fromJSDate('new Date(2000, 0, 1, 12, 12, 12)')).toEqual(new Date(2000, 0, 1, 12, 12, 12));
      expect(fromJSDate('new Date(2000, 0, 1, 12, 12, 12, 1)')).toEqual(new Date(2000, 0, 1, 12, 12, 12, 1));
    });
  });

  describe('toJSDate', () => {
    test('convert a date to JS new Date()', () => {
      expect(toJSDate(new Date(2000, 0))).toEqual('new Date(2000, 0, 1, 0, 0, 0, 0);');
      expect(toJSDate(new Date(2000, 0, 1, 12, 12))).toEqual('new Date(2000, 0, 1, 12, 12, 0, 0);');
      expect(toJSDate(new Date(2000, 0, 1, 12, 12, 12))).toEqual('new Date(2000, 0, 1, 12, 12, 12, 0);');
      expect(toJSDate(new Date(2000, 0, 1, 12, 12, 12, 1))).toEqual('new Date(2000, 0, 1, 12, 12, 12, 1);');
    });
  });
});

describe('win32FileTimeToUnix', () => {
  test('should correctly convert Win32 FILETIME to UNIX timestamp', () => {
    const fileTime = '132271200000000000';
    const expectedDate = new Date(Date.UTC(2020, 1, 25, 16, 0, 0));
    expect(win32FileTimeToUnix(fileTime)).toEqual(expectedDate);
  });

  test('should handle zero FILETIME', () => {
    expect(win32FileTimeToUnix('0')).toEqual(new Date(1601, 0, 1, 0, 0, 0));
  });
});

describe('dateToWin32FileTime', () => {
  test('should correctly convert Date to Win32 FILETIME', () => {
    const date = new Date(Date.UTC(2020, 1, 25, 16, 0, 0));
    const expectedFileTime = '132271200000000000';
    expect(dateToWin32FileTime(date)).toBe(expectedFileTime);
  });

  test('should handle epoch (1970-01-01)', () => {
    const date = new Date(0);
    const expectedFileTime = '116444736000000000';
    expect(dateToWin32FileTime(date)).toBe(expectedFileTime);
  });
});

describe('lDAPTimestampToDate', () => {
  test('should correctly parse LDAP timestamp', () => {
    const ldapTimestamp = '20240101120013Z'; // January 1, 2024, 12:00:13 UTC
    expect(lDAPTimestampToDate(ldapTimestamp)).toEqual(new Date(Date.UTC(2024, 0, 1, 12, 0, 13)));
  });

  test('should return current date on invalid input', () => {
    expect(lDAPTimestampToDate('invalid')).toBeInstanceOf(Date);
  });
});

describe('dateToLDAPTimestamp', () => {
  test('should correctly convert Date to LDAP timestamp', () => {
    const date = new Date(Date.UTC(2024, 0, 1, 12, 0, 13));
    expect(dateToLDAPTimestamp(date)).toBe('20240101120013Z');
  });

  test('should correctly pad single-digit values', () => {
    const date = new Date(Date.UTC(2024, 4, 9, 4, 5, 6)); // May 9, 2024, 04:05:06 UTC
    expect(dateToLDAPTimestamp(date)).toBe('20240509040506Z');
  });

  describe('jalali dates', () => {
    const dates = [
      { jalali: '1405/10/09', gregorian: [2026, 12, 30] },
      { jalali: '1403/12/30', gregorian: [2025, 3, 20] }, // Last day of a leap year
      { jalali: '1404/01/01', gregorian: [2025, 3, 21] },
      { jalali: '1357/11/22', gregorian: [1979, 2, 11] },
      { jalali: '1300/01/01', gregorian: [1921, 3, 21] },
    ];

    for (const {
      jalali,
      gregorian: [year, month, day],
    } of dates) {
      test(`${jalali} is ${year}-${month}-${day}`, () => {
        expect(dateToJalali(new Date(year, month - 1, day, 14, 30, 5))).toBe(`${jalali} 14:30:05`);
        expect(jalaliToDate(jalali)).toEqual(new Date(year, month - 1, day));
        expect(jalaliToDate(`${jalali} 14:30:05`)).toEqual(new Date(year, month - 1, day, 14, 30, 5));
      });
    }

    test('the conversion agrees with the one of the platform, for each day of 30 years', () => {
      const formatter = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });

      for (const date = new Date(2005, 0, 1, 12); date.getFullYear() < 2035; date.setDate(date.getDate() + 1)) {
        const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
        const jalali = dateToJalali(date);

        expect(jalali).toBe(`${parts.year}/${parts.month}/${parts.day} 12:00:00`);
        expect(jalaliToDate(jalali)).toEqual(date);
      }
    });

    test('the time, the digits and the separator can have several forms', () => {
      expect(jalaliToDate('1405/10/9 8:05')).toEqual(new Date(2026, 11, 30, 8, 5));
      expect(jalaliToDate('1405-10-09')).toEqual(new Date(2026, 11, 30));
      expect(jalaliToDate(' ۱۴۰۵/۱۰/۰۹ ۱۴:۳۰ ')).toEqual(new Date(2026, 11, 30, 14, 30));
      expect(jalaliToDate('١٤٠٥/١٠/٠٩')).toEqual(new Date(2026, 11, 30));
    });

    test('the impossible dates are invalid', () => {
      for (const date of [
        '1404/12/30',
        '1405/07/31',
        '1405/13/01',
        '1405/00/01',
        '1405/10/09 24:00',
        '1405/10-09',
        '2024/01/15',
        '1405',
        'foo',
        '',
      ]) {
        expect(jalaliToDate(date).getTime(), date).toBeNaN();
      }
    });

    test('only the unambiguous dates are recognized', () => {
      expect(isJalaliDateString('1405/10/09')).toBe(true);
      expect(isJalaliDateString('۱۴۰۵/۱۰/۰۹')).toBe(true);
      expect(isJalaliDateString('1405/10/09 14:30')).toBe(true);

      expect(isJalaliDateString('1405-10-09')).toBe(false);
      expect(isJalaliDateString('2024/01/15')).toBe(false);
      expect(isJalaliDateString('')).toBe(false);
      expect(isJalaliDateString()).toBe(false);
    });

    test('a date being typed could be a jalali date', () => {
      const date = '1405-10-09 14:30:05';
      for (let length = 1; length <= date.length; length++) {
        expect(isPartialJalaliDateString(date.slice(0, length)), date.slice(0, length)).toBe(true);
      }

      for (const other of ['2', '2024-01-15', '14055', '1681333824', '1405-10-09T14:30:05Z', 'Wed']) {
        expect(isPartialJalaliDateString(other), other).toBe(false);
      }
    });
  });
});

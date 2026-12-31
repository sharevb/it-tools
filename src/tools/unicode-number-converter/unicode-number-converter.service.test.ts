import { describe, expect, it } from 'vitest';
import { convertUnicodeNumbers } from './unicode-number-converter.service';

describe('unicode-number-converter', () => {
  it('converts the digits of all scripts', () => {
    expect(convertUnicodeNumbers('۰۱۲۳۴۵۶۷۸۹')).toBe('0123456789'); // U+06F0-U+06F9
    expect(convertUnicodeNumbers('٠١٢٣٤٥٦٧٨٩')).toBe('0123456789'); // U+0660-U+0669
    expect(convertUnicodeNumbers('०१२३४५६७८९')).toBe('0123456789'); // Devanagari
    expect(convertUnicodeNumbers('০১২৩৪৫৬৭৮৯')).toBe('0123456789'); // Bengali
    expect(convertUnicodeNumbers('௦௧௨௩௪௫௬௭௮௯')).toBe('0123456789'); // Tamil
    expect(convertUnicodeNumbers('๐๑๒๓๔๕๖๗๘๙')).toBe('0123456789'); // Thai
    expect(convertUnicodeNumbers('０１２３４５６７８９')).toBe('0123456789'); // Fullwidth
    expect(convertUnicodeNumbers('𝟎𝟏𝟗𝟘𝟙𝟡𝟢𝟫𝟬𝟵𝟶𝟿')).toBe('019019090909'); // Five styles without a gap between them
  });

  it('agrees with the digits the browser knows for each numbering system', () => {
    const systems = Intl.supportedValuesOf('numberingSystem').filter((system) => system !== 'hanidec');
    expect(systems.length).toBeGreaterThan(50);

    for (const system of systems) {
      const digits = new Intl.NumberFormat(`en-u-nu-${system}`, { useGrouping: false }).format(9876543210);
      expect(convertUnicodeNumbers(digits), system).toBe('9876543210');
    }
  });

  it('keeps the rest of the text', () => {
    const text = 'سفارش شمارهٔ ۱۲۳ در تاریخ ۱۴۰۵/۱۰/۰۹ ثبت شد؛ Order #42 — ½ Ⅳ é 😀\n\tend';
    expect(convertUnicodeNumbers(text)).toBe(text.replace('۱۲۳', '123').replace('۱۴۰۵/۱۰/۰۹', '1405/10/09'));
    expect(convertUnicodeNumbers('')).toBe('');
  });

  it('converts the separators only inside numbers', () => {
    expect(convertUnicodeNumbers('۱۲٬۳۴۵٫۶۷ و ٪۲۰ و ۵۰٪')).toBe('12,345.67 و %20 و 50%');
    expect(convertUnicodeNumbers('٫ ٬ ٪')).toBe('٫ ٬ ٪');
    expect(convertUnicodeNumbers('۱۲٬۳۴۵٫۶۷', { separators: false })).toBe('12٬345٫67');
  });

  describe('chinese and japanese numerals', () => {
    it.each([
      ['二〇二六年十二月三十日', '2026年12月30日'],
      ['〇一二三四五六七八九', '0123456789'],
      ['十', '10'],
      ['十五', '15'],
      ['二十', '20'],
      ['三百二十五', '325'],
      ['一百零五', '105'],
      ['一千零一', '1001'],
      ['两千', '2000'],
      ['一万二千', '12000'],
      ['一亿二千三百四十五万六千七百八十九', '123456789'],
      ['九千九百九十九兆', '9999000000000000'],
      ['壹仟贰佰叁拾肆', '1234'],
      ['壱万弐千円', '12000円'],
      ['金額：五百円', '金額：500円'],
    ])('converts %s', (text, expected) => {
      expect(convertUnicodeNumbers(text)).toBe(expected);
    });

    it('leaves what is not a number', () => {
      for (const text of ['大陆', '参加', '万', '百千万十', '一二百', '3万', '1.5万', '東京', '北京']) {
        expect(convertUnicodeNumbers(text), text).toBe(text);
      }
    });

    it('can be turned off, for texts where they are part of words', () => {
      expect(convertUnicodeNumbers('一般 ３ 三', { chineseNumerals: false })).toBe('一般 3 三');
    });
  });

  it('converts superscript, subscript and circled numbers only when asked', () => {
    expect(convertUnicodeNumbers('x² H₂O ① ⑳ ½ ⑴')).toBe('x² H₂O ① ⑳ ½ ⑴');
    expect(convertUnicodeNumbers('x² H₂O ① ⑳ ½ ⑴', { styledNumbers: true })).toBe('x2 H2O 1 20 ½ ⑴');
  });
});

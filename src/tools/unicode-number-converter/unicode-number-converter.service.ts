export interface NumberConversionOptions {
  /** Numbers written with Chinese characters, also used in Japanese: 三百二十五 */
  chineseNumerals?: boolean;
  /** Separators of Arabic and Persian numbers: ۱۲٬۳۴۵٫۶۷ */
  separators?: boolean;
  /** Superscript, subscript and circled numbers: x², H₂O, ① */
  styledNumbers?: boolean;
}

const isDecimalDigit = (codePoint: number) => /^\p{Nd}$/u.test(String.fromCodePoint(codePoint));

const digitValues = new Map<string, string>();

/**
 * Unicode keeps the decimal digits of every script in order, from 0 to 9 without gaps. So the value of a digit
 * is its distance from the start of its range, and new scripts work without a list to maintain.
 */
function getDigitValue(digit: string): string {
  const known = digitValues.get(digit);
  if (known !== undefined) {
    return known;
  }

  const codePoint = digit.codePointAt(0) ?? 0;
  let start = codePoint;
  while (isDecimalDigit(start - 1)) {
    start--;
  }

  const value = String((codePoint - start) % 10);
  digitValues.set(digit, value);
  return value;
}

const chineseDigits: Record<string, number> = Object.fromEntries(
  [
    '〇零',
    '一壹壱弌〡',
    '二贰貳弐两兩〢',
    '三叁參参叄弎〣',
    '四肆〤',
    '五伍〥',
    '六陆陸〦',
    '七柒漆〧',
    '八捌〨',
    '九玖〩',
  ].flatMap((characters, value) => [...characters].map((character) => [character, value])),
);
const chineseSmallUnits: Record<string, number> = {
  十: 10,
  拾: 10,
  百: 100,
  佰: 100,
  陌: 100,
  千: 1000,
  仟: 1000,
  阡: 1000,
};
const chineseLargeUnits: Record<string, bigint> = {
  万: 10n ** 4n,
  萬: 10n ** 4n,
  亿: 10n ** 8n,
  億: 10n ** 8n,
  兆: 10n ** 12n,
};

// Forms made for contracts and banknotes. Alone they are mostly part of a word, such as 大陆 (mainland) or 参加
// (to take part), and so are the large units: 万一 (in case).
const onlyInLongerNumbers = new Set('壹壱弌贰貳弐叁參参叄弎肆伍陆陸柒漆捌玖拾佰陌仟阡万萬亿億兆');

const chineseNumber = new RegExp(
  `[${[chineseDigits, chineseSmallUnits, chineseLargeUnits].flatMap((characters) => Object.keys(characters)).join('')}]+`,
  'gu',
);

/** Reads a number with units, such as 三百二十五 or 一亿二千万, or returns undefined when it is not one. */
function parseChineseNumber(characters: string[]): bigint | undefined {
  let total = 0n;
  let section = 0;
  let digit: number | undefined;
  let lastSmallUnit = Number.POSITIVE_INFINITY;
  let lastLargeUnit: bigint | undefined;

  for (const character of characters) {
    const smallUnit = chineseSmallUnits[character];
    const largeUnit = chineseLargeUnits[character];

    if (smallUnit !== undefined) {
      if (smallUnit >= lastSmallUnit) {
        return undefined;
      }
      // The one is often left out: 十五 is 15
      section += (digit || 1) * smallUnit;
      lastSmallUnit = smallUnit;
      digit = undefined;
    } else if (largeUnit !== undefined) {
      section += digit ?? 0;
      if (section === 0 || (lastLargeUnit !== undefined && largeUnit >= lastLargeUnit)) {
        return undefined;
      }
      total += BigInt(section) * largeUnit;
      lastLargeUnit = largeUnit;
      section = 0;
      digit = undefined;
      lastSmallUnit = Number.POSITIVE_INFINITY;
    } else {
      // A zero only fills the gap of a missing unit: 一百零五 is 105. Two other digits in a row are not a number
      if (digit) {
        return undefined;
      }
      digit = chineseDigits[character];
    }
  }

  return total + BigInt(section + (digit ?? 0));
}

function convertChineseNumber(text: string): string {
  const characters = [...text];
  if (characters.length === 1 && onlyInLongerNumbers.has(text)) {
    return text;
  }
  if (characters.every((character) => character in chineseDigits)) {
    return characters.map((character) => chineseDigits[character]).join('');
  }
  return parseChineseNumber(characters)?.toString() ?? text;
}

/** Writes the numbers of any script with the digits 0 to 9, and leaves the rest of the text as it is. */
export function convertUnicodeNumbers(
  text: string,
  { chineseNumerals = true, separators = true, styledNumbers = false }: NumberConversionOptions = {},
): string {
  let result = text;

  if (separators) {
    result = result
      .replace(/(?<=\p{Nd})\u066B(?=\p{Nd})/gu, '.')
      .replace(/(?<=\p{Nd})\u066C(?=\p{Nd})/gu, ',')
      .replace(/(?<=\p{Nd}\s?)\u066A|\u066A(?=\s?\p{Nd})/gu, '%');
  }

  result = result.replace(/[^\P{Nd}0-9]/gu, getDigitValue);

  if (chineseNumerals) {
    result = result.replace(chineseNumber, convertChineseNumber);
  }

  if (styledNumbers) {
    result = result.replace(/\p{No}/gu, (character) => {
      const plain = character.normalize('NFKC');
      return /^[0-9]+$/.test(plain) ? plain : character;
    });
  }

  return result;
}

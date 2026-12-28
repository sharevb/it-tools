import { randFromArray, randIndex, shuffleArrayMutate } from '@/utils/random';

const CHARACTER_SETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>?/',
};

export function createPassword({
  length = 20,
  withUppercase = true,
  withLowercase = true,
  withNumbers = true,
  withSymbols = true,
  excludeSimilar = true,
  customCharacters = '',
  minLetters = 0,
  minNumbers = 0,
  minSymbols = 0,
}: {
  length?: number;
  withUppercase?: boolean;
  withLowercase?: boolean;
  withNumbers?: boolean;
  withSymbols?: boolean;
  excludeSimilar?: boolean;
  customCharacters?: string;
  minLetters?: number;
  minNumbers?: number;
  minSymbols?: number;
}) {
  const excludedCharacters = excludeSimilar ? new Set('Il1O0o') : new Set<string>();
  const sanitize = (characters: string) =>
    Array.from(new Set(Array.from(characters)))
      .filter((character) => !excludedCharacters.has(character))
      .join('');

  const uppercase = withUppercase ? sanitize(CHARACTER_SETS.uppercase) : '';
  const lowercase = withLowercase ? sanitize(CHARACTER_SETS.lowercase) : '';
  const numbers = withNumbers ? sanitize(CHARACTER_SETS.numbers) : '';
  const symbols = withSymbols ? sanitize(CHARACTER_SETS.symbols) : '';
  const custom = sanitize(customCharacters);

  const characterSets = [uppercase, lowercase, numbers, symbols, custom].filter(Boolean);

  const passwordLength = Math.max(0, Math.floor(length));
  if (!characterSets.length) {
    return '';
  }

  const alphabet = Array.from(new Set(characterSets.join('')));
  const characters = characterSets.map((characters) => randFromArray(Array.from(characters)) as string);

  // Extra characters needed to satisfy the requested minimums, on top of the one character per selected set
  const minimums: [pool: string, minimum: number][] = [
    [sanitize(uppercase + lowercase), minLetters],
    [numbers, minNumbers],
    [symbols, minSymbols],
  ];

  for (const [pool, minimum] of minimums) {
    const poolCharacters = new Set(Array.from(pool));
    const needed =
      Math.max(0, Math.floor(Number.isFinite(minimum) ? minimum : 0)) -
      characters.filter((character) => poolCharacters.has(character)).length;

    if (needed > 0) {
      if (!pool) {
        return '';
      }
      characters.push(...Array.from({ length: needed }, () => randFromArray(Array.from(pool)) as string));
    }
  }

  if (passwordLength < characters.length) {
    return '';
  }

  characters.push(
    ...Array.from({ length: passwordLength - characters.length }, () => alphabet[randIndex(alphabet.length)]),
  );

  return shuffleArrayMutate(characters).join('');
}

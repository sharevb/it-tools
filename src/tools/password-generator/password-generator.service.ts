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
}: {
  length?: number;
  withUppercase?: boolean;
  withLowercase?: boolean;
  withNumbers?: boolean;
  withSymbols?: boolean;
  excludeSimilar?: boolean;
  customCharacters?: string;
}) {
  const excludedCharacters = excludeSimilar ? new Set('Il1O0o') : new Set<string>();
  const characterSets = [
    withUppercase ? CHARACTER_SETS.uppercase : '',
    withLowercase ? CHARACTER_SETS.lowercase : '',
    withNumbers ? CHARACTER_SETS.numbers : '',
    withSymbols ? CHARACTER_SETS.symbols : '',
    customCharacters,
  ]
    .map((characters) =>
      Array.from(new Set(Array.from(characters)))
        .filter((character) => !excludedCharacters.has(character))
        .join(''),
    )
    .filter(Boolean);

  const passwordLength = Math.max(0, Math.floor(length));
  if (!characterSets.length || passwordLength < characterSets.length) {
    return '';
  }

  const alphabet = Array.from(new Set(characterSets.join('')));
  const characters = characterSets.map((characters) => randFromArray(Array.from(characters)) as string);
  characters.push(
    ...Array.from({ length: passwordLength - characters.length }, () => alphabet[randIndex(alphabet.length)]),
  );

  return shuffleArrayMutate(characters).join('');
}

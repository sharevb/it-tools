import { describe, expect, it } from 'vitest';
import { generateNumeronym } from './numeronym-generator.service';

describe('numeronym-generator service', () => {
  describe('generateNumeronym', () => {
    it('a numeronym of a word is the first letter, the number of letters between the first and the last letter, and the last letter', () => {
      expect(generateNumeronym('internationalization')).toBe('i18n');
      expect(generateNumeronym('accessibility')).toBe('a11y');
      expect(generateNumeronym('localization')).toBe('l10n');
    });
    it('a numeronym of a word with 3 letters is the word itself', () => {
      expect(generateNumeronym('abc')).toBe('abc');
    });
  });
  it('keeps short words with supplementary characters intact', () => {
    expect(generateNumeronym('𠮷野家')).toBe('𠮷野家');
  });
  it('preserves supplementary characters at both ends and counts them once inside', () => {
    expect(generateNumeronym('𠮷田太郎')).toBe('𠮷2郎');
    expect(generateNumeronym('A𠮷BC')).toBe('A2C');
    expect(generateNumeronym('XYZ𠮷')).toBe('X2𠮷');
  });
  it('keeps a combining mark attached to the letter it modifies', () => {
    expect(generateNumeronym('cafe\u0301')).toBe('c2e\u0301');
  });
});

import { describe, expect, it, vi } from 'vitest';
import { createPassword } from './password-generator.service';

describe('password-generator', () => {
  it('uses the browser cryptographic random source', () => {
    const spy = vi.spyOn(Math, 'random');
    createPassword({ length: 64 });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('generates a password of the requested length', () => {
    expect(createPassword({ length: 64 })).toHaveLength(64);
  });

  it('includes every selected character type', () => {
    const password = createPassword({ length: 64, excludeSimilar: false });

    expect(password).toMatch(/[A-Z]/);
    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[0-9]/);
    expect(password).toMatch(/[!@#$%^&*()\-_=+\[\]{};:,.<>?/]/);
  });

  it('excludes visually similar characters by default', () => {
    const password = createPassword({ length: 512, customCharacters: 'Il1O0o' });

    expect(password).not.toMatch(/[Il1O0o]/);
  });

  it('includes custom characters', () => {
    const password = createPassword({
      length: 4,
      withUppercase: false,
      withLowercase: false,
      withNumbers: false,
      withSymbols: false,
      customCharacters: '甲乙丙丁',
    });

    expect(password).toMatch(/^[甲乙丙丁]{4}$/);
  });

  it('returns an empty string when no usable characters are selected', () => {
    expect(
      createPassword({
        withUppercase: false,
        withLowercase: false,
        withNumbers: false,
        withSymbols: false,
      }),
    ).toBe('');
  });

  it('returns an empty string when the length cannot include every selected type', () => {
    expect(createPassword({ length: 3 })).toBe('');
  });

  it('respects the requested minimums', () => {
    const password = createPassword({
      length: 20,
      excludeSimilar: false,
      minLetters: 8,
      minNumbers: 6,
      minSymbols: 4,
    });

    expect(password).toHaveLength(20);
    expect(password.match(/[A-Za-z]/g)!.length).toBeGreaterThanOrEqual(8);
    expect(password.match(/[0-9]/g)!.length).toBeGreaterThanOrEqual(6);
    expect(password.match(/[!@#$%^&*()\-_=+\[\]{};:,.<>?/]/g)!.length).toBeGreaterThanOrEqual(4);
  });

  it('counts the characters already taken from each set towards the minimums', () => {
    const password = createPassword({
      length: 6,
      excludeSimilar: false,
      withUppercase: false,
      withLowercase: true,
      withNumbers: true,
      withSymbols: false,
      minLetters: 3,
      minNumbers: 3,
    });

    expect(password).toHaveLength(6);
    expect(password.match(/[a-z]/g)).toHaveLength(3);
    expect(password.match(/[0-9]/g)).toHaveLength(3);
  });

  it('returns an empty string when the minimums exceed the length', () => {
    expect(createPassword({ length: 8, minLetters: 4, minNumbers: 4, minSymbols: 2 })).toBe('');
  });

  it('returns an empty string when a minimum cannot be satisfied by the selected types', () => {
    expect(createPassword({ length: 20, withSymbols: false, minSymbols: 2 })).toBe('');
  });
});

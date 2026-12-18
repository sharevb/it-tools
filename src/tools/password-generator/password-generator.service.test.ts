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
});

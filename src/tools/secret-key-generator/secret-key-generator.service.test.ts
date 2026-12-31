import { describe, expect, it } from 'vitest';
import { encodeKey, generateKeyBytes } from './secret-key-generator.service';

describe('secret-key-generator', () => {
  it('generates a new key of the chosen size each time', () => {
    for (const bits of [128, 192, 256, 384, 512]) {
      const key = generateKeyBytes(bits);
      expect(key).toHaveLength(bits / 8);
      expect(generateKeyBytes(bits)).not.toEqual(key);
    }
  });

  it('writes the same bytes in each encoding', () => {
    const bytes = Uint8Array.of(0, 15, 251, 255, 254, 1, 2);
    expect(encodeKey(bytes, 'hex')).toBe('000ffbfffe0102');
    expect(encodeKey(bytes, 'base64')).toBe('AA/7//4BAg==');
    expect(encodeKey(bytes, 'base64url')).toBe('AA_7__4BAg');
  });
});

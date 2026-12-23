import { describe, expect, it } from 'vitest';
import { NanoAddressError, decodeAddress, publicKeyToAddress, rawToXno, xnoToRaw } from './nano-address.service';

// Nano genesis account (docs.nano.org, protocol design / ledger)
const GENESIS_ADDRESS = 'nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3';
const GENESIS_PUBLIC_KEY = 'E89208DD038FBB269987689621D52292AE9C35941A7484756ECCED92A65093BA';
// Burn address: public key of all zeros
const BURN_ADDRESS = 'nano_1111111111111111111111111111111111111111111111111111hifc8npp';

describe('nano-address', () => {
  describe('decodeAddress', () => {
    it('decodes the genesis account into its public key', async () => {
      const decoded = await decodeAddress(GENESIS_ADDRESS);
      expect(decoded.publicKey).toBe(GENESIS_PUBLIC_KEY);
      expect(decoded.prefix).toBe('nano');
    });

    it('decodes the burn address into a zero public key', async () => {
      expect((await decodeAddress(BURN_ADDRESS)).publicKey).toBe('0'.repeat(64));
    });

    it('accepts the legacy xrb_ prefix, upper case and surrounding spaces', async () => {
      const decoded = await decodeAddress(`  ${GENESIS_ADDRESS.replace('nano_', 'xrb_').toUpperCase()} `);
      expect(decoded.prefix).toBe('xrb');
      expect(decoded.publicKey).toBe(GENESIS_PUBLIC_KEY);
      expect(decoded.address).toBe(GENESIS_ADDRESS);
    });

    it('rejects a changed character with a checksum error', async () => {
      const tampered = `${GENESIS_ADDRESS.slice(0, 20)}${GENESIS_ADDRESS[20] === '1' ? '3' : '1'}${GENESIS_ADDRESS.slice(21)}`;
      await expect(decodeAddress(tampered)).rejects.toMatchObject({ code: 'invalid-checksum' });
    });

    it('rejects malformed input', async () => {
      for (const input of [
        '',
        'nano_123',
        `${GENESIS_ADDRESS}1`,
        GENESIS_ADDRESS.replace('nano_', 'ban_'),
        GENESIS_ADDRESS.replace('nano_3', 'nano_5'),
        'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
      ]) {
        await expect(decodeAddress(input)).rejects.toBeInstanceOf(NanoAddressError);
      }
    });
  });

  describe('publicKeyToAddress', () => {
    it('encodes the genesis public key', async () => {
      expect(await publicKeyToAddress(GENESIS_PUBLIC_KEY)).toBe(GENESIS_ADDRESS);
      expect(await publicKeyToAddress(GENESIS_PUBLIC_KEY.toLowerCase(), 'xrb')).toBe(
        GENESIS_ADDRESS.replace('nano_', 'xrb_'),
      );
    });

    it('encodes the zero key as the burn address', async () => {
      expect(await publicKeyToAddress('0'.repeat(64))).toBe(BURN_ADDRESS);
    });

    it('round-trips', async () => {
      const key = 'B0311EA55708D6A53C75CDBF88300259C6D018522FE3D4D0A242E431F9E8B6D0';
      expect((await decodeAddress(await publicKeyToAddress(key))).publicKey).toBe(key);
    });

    it('rejects keys that are not 32 bytes of hex', async () => {
      await expect(publicKeyToAddress('abc')).rejects.toMatchObject({ code: 'invalid-public-key' });
      await expect(publicKeyToAddress('Z'.repeat(64))).rejects.toMatchObject({ code: 'invalid-public-key' });
    });
  });

  describe('raw / XNO', () => {
    it('converts raw to XNO exactly', () => {
      expect(rawToXno('1000000000000000000000000000000')).toBe('1');
      expect(rawToXno('1')).toBe('0.000000000000000000000000000001');
      expect(rawToXno('0')).toBe('0');
      expect(rawToXno('133248297920938463463374607431768211455')).toBe('133248297.920938463463374607431768211455');
    });

    it('converts XNO to raw exactly', () => {
      expect(xnoToRaw('1')).toBe('1000000000000000000000000000000');
      expect(xnoToRaw('0.000001')).toBe('1000000000000000000000000');
      expect(xnoToRaw('.5')).toBe('500000000000000000000000000000');
      expect(xnoToRaw('133248297.920938463463374607431768211455')).toBe('133248297920938463463374607431768211455');
    });

    it('rejects invalid amounts', () => {
      expect(() => rawToXno('1.5')).toThrow();
      expect(() => rawToXno('-1')).toThrow();
      expect(() => xnoToRaw('1.0000000000000000000000000000001')).toThrow();
      expect(() => xnoToRaw('abc')).toThrow();
      expect(() => xnoToRaw('')).toThrow();
    });
  });
});

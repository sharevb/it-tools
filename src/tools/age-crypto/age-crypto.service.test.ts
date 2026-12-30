import { describe, expect, it } from 'vitest';
import { decrypt, decryptText, encrypt, encryptText, generateKeys } from './age-crypto.service';

describe('age-crypto', () => {
  it('generates a key pair in the format of the age command', async () => {
    const { privateKey, publicKey } = await generateKeys();
    expect(privateKey).toMatch(/^AGE-SECRET-KEY-1[0-9A-Z]{58}$/);
    expect(publicKey).toMatch(/^age1[0-9a-z]{58}$/);
    expect((await generateKeys()).privateKey).not.toBe(privateKey);
  });

  it('encrypts a message that only its key can open', async () => {
    const [mine, other] = [await generateKeys(), await generateKeys()];
    const encrypted = await encryptText(mine.publicKey, 'سلام, age');

    expect(encrypted).toMatch(/^-----BEGIN AGE ENCRYPTED FILE-----\n/);
    expect(await decryptText(mine.privateKey, `\n${encrypted}\n`)).toBe('سلام, age');
    await expect(decryptText(other.privateKey, encrypted)).rejects.toThrow('no identity matched');
  });

  it('accepts several keys and the comments of a key file', async () => {
    const [first, second] = [await generateKeys(), await generateKeys()];
    const encrypted = await encryptText(`# team\n${first.publicKey}\n\n ${second.publicKey} \n`, 'shared');

    expect(await decryptText(`# created: today\n${second.privateKey}\n`, encrypted)).toBe('shared');
    expect(await decryptText(first.privateKey, encrypted)).toBe('shared');
  });

  it('encrypts files as binary, and opens both file formats', async () => {
    const { privateKey, publicKey } = await generateKeys();
    const content = Uint8Array.from({ length: 70_000 }, (_, i) => i % 256);
    const encrypted = await encrypt(publicKey, content);

    expect(new TextDecoder().decode(encrypted.subarray(0, 21))).toBe('age-encryption.org/v1');
    expect(await decrypt(privateKey, encrypted)).toEqual(content);
    const armored = new TextEncoder().encode(await encryptText(publicKey, 'text format'));
    expect(new TextDecoder().decode(await decrypt(privateKey, armored))).toBe('text format');
  });

  it('refuses missing keys, wrong keys and altered messages', async () => {
    const { privateKey, publicKey } = await generateKeys();
    await expect(encryptText('', 'message')).rejects.toThrow('no recipients specified');
    await expect(encryptText('ssh-ed25519 AAAA', 'message')).rejects.toThrow('unrecognized recipient type');

    const encrypted = await encrypt(publicKey, 'message');
    encrypted[encrypted.length - 1] ^= 1;
    await expect(decrypt(privateKey, encrypted)).rejects.toThrow();
  });
});

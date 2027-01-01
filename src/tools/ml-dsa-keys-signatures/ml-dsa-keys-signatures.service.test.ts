import { ml_dsa44, ml_dsa65, ml_dsa87 } from '@noble/post-quantum/ml-dsa.js';
import { describe, expect, it } from 'vitest';
import {
  type MlDsaParameterSet,
  generateKeyPair,
  mlDsaParameterSets,
  signMessage,
  verifyMessage,
} from './ml-dsa-keys-signatures.service';

// Node's own modules: an import would give the browser polyfills from vite.config.ts.
const { createPrivateKey, createPublicKey, sign, verify } = globalThis.process.getBuiltinModule('node:crypto');

const message = 'Grüße, 世界';
const pem = (label: string, der: Buffer) =>
  `-----BEGIN ${label}-----\n${der.toString('base64')}\n-----END ${label}-----`;

const expandedKey = (parameterSet: MlDsaParameterSet, seed: Uint8Array) =>
  ({ 'ML-DSA-44': ml_dsa44, 'ML-DSA-65': ml_dsa65, 'ML-DSA-87': ml_dsa87 })[parameterSet].keygen(seed).secretKey;

describe('ml-dsa-keys-signatures', () => {
  describe.each(mlDsaParameterSets)('%s', (parameterSet) => {
    it('makes keys and signatures that OpenSSL accepts, and the other way around', () => {
      const keys = generateKeyPair(parameterSet);
      const privateKey = createPrivateKey(keys.privateKey);
      const publicKey = createPublicKey(keys.publicKey);

      expect(privateKey.asymmetricKeyType).toBe(parameterSet.toLowerCase());
      expect(createPublicKey(privateKey).export({ type: 'spki', format: 'pem' }).toString().trim()).toBe(
        keys.publicKey,
      );
      const signature = Buffer.from(signMessage(message, keys.privateKey), 'base64');
      expect(verify(null, Buffer.from(message), publicKey, signature)).toBe(true);
      const other = sign(null, Buffer.from(message), privateKey).toString('base64');
      expect(verifyMessage(message, other, keys.publicKey)).toBe(true);
    });

    it('reads the expanded and the combined private key as well', () => {
      const keys = generateKeyPair(parameterSet);
      const length = { 'ML-DSA-44': 2560, 'ML-DSA-65': 4032, 'ML-DSA-87': 4896 }[parameterSet];
      const seedOnly = Buffer.from(keys.privateKey.split('\n').slice(1, -1).join(''), 'base64');
      const seed = seedOnly.subarray(-32);
      const algorithm = seedOnly.subarray(5, 18);
      const header = (tag: number, size: number) => Buffer.from([tag, 0x82, size >> 8, size & 0xff]);
      const wrap = (inner: Buffer) => {
        const body = Buffer.concat([Buffer.from([2, 1, 0]), algorithm, header(0x04, inner.length), inner]);
        return pem('PRIVATE KEY', Buffer.concat([header(0x30, body.length), body]));
      };
      const expanded = Buffer.concat([header(0x04, length), expandedKey(parameterSet, seed)]);
      const both = (s: Buffer) => {
        const body = Buffer.concat([Buffer.from([0x04, 32]), s, expanded]);
        return wrap(Buffer.concat([header(0x30, body.length), body]));
      };

      for (const key of [wrap(expanded), both(seed)]) {
        expect(createPrivateKey(key).asymmetricKeyType).toBe(parameterSet.toLowerCase());
        expect(verifyMessage(message, signMessage(message, key), keys.publicKey)).toBe(true);
      }
      expect(() => signMessage(message, both(Buffer.alloc(32)))).toThrow('do not belong together');
    });
  });

  it('refuses a changed message, a changed or cut signature, and another key', () => {
    const { privateKey, publicKey } = generateKeyPair('ML-DSA-44');
    const signature = signMessage(message, privateKey);
    const changed = Buffer.from(signature, 'base64');
    changed[100]! ^= 1;

    expect(verifyMessage(message, signature, publicKey)).toBe(true);
    expect(verifyMessage(`${message}!`, signature, publicKey)).toBe(false);
    expect(verifyMessage(message, changed.toString('base64'), publicKey)).toBe(false);
    expect(verifyMessage(message, changed.subarray(0, -1).toString('base64'), publicKey)).toBe(false);
    expect(verifyMessage(message, signature, generateKeyPair('ML-DSA-44').publicKey)).toBe(false);
    expect(verifyMessage(message, signature, generateKeyPair('ML-DSA-65').publicKey)).toBe(false);
  });

  it('makes a new key each time, and the same key from the same seed', () => {
    const seed = new Uint8Array(32).fill(7);
    expect(generateKeyPair('ML-DSA-65', seed)).toEqual(generateKeyPair('ML-DSA-65', seed));
    expect(generateKeyPair('ML-DSA-65').privateKey).not.toBe(generateKeyPair('ML-DSA-65').privateKey);
  });

  it('refuses what is no ML-DSA key', () => {
    const { privateKey, publicKey } = generateKeyPair('ML-DSA-44');
    const ed25519 = pem('PUBLIC KEY', Buffer.from(`302a300506032b6570032100${'00'.repeat(32)}`, 'hex'));
    expect(() => verifyMessage(message, 'AAAA', ed25519)).toThrow('Not an ML-DSA public key');
    expect(() => verifyMessage(message, 'AAAA', privateKey)).toThrow('Not a PEM public key');
    expect(() => signMessage(message, publicKey)).toThrow('Not a PEM private key');
    expect(() => signMessage(message, '')).toThrow('Not a PEM private key');
  });
});

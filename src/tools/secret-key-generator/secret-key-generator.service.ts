import { Base64 } from 'js-base64';

export type SecretKeyEncoding = 'hex' | 'base64' | 'base64url';

export function generateKeyBytes(bits: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(bits / 8));
}

export function encodeKey(bytes: Uint8Array, encoding: SecretKeyEncoding): string {
  switch (encoding) {
    case 'hex':
      return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    case 'base64':
      return Base64.fromUint8Array(bytes);
    case 'base64url':
      return Base64.fromUint8Array(bytes, true);
  }
}

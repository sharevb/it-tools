import { blake2b } from 'hash-wasm';

// Nano (XNO) account addresses: "nano_" (or the legacy "xrb_") + 52 characters
// encoding the 32-byte public key + 8 characters encoding a 5-byte checksum,
// in Nano's own base32 alphabet. The checksum is blake2b(publicKey, 5 bytes), reversed.
// Reference: https://docs.nano.org/integration-guides/the-basics/#account-public-address
export const NANO_ALPHABET = '13456789abcdefghijkmnopqrstuwxyz';

const ADDRESS_REGEX = /^(nano|xrb)_[13][13456789abcdefghijkmnopqrstuwxyz]{59}$/;

// 1 XNO = 10^30 raw (the protocol's smallest unit)
export const RAW_PER_XNO = 10n ** 30n;

export type NanoAddressErrorCode = 'invalid-format' | 'invalid-checksum' | 'invalid-public-key';

export class NanoAddressError extends Error {
  constructor(public readonly code: NanoAddressErrorCode) {
    super(code);
  }
}

function base32Encode(bytes: Uint8Array): string {
  // bytes.length * 8 is padded at the front up to a multiple of 5 bits
  let value = 0n;
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }
  const length = Math.ceil((bytes.length * 8) / 5);
  let out = '';
  for (let i = 0; i < length; i++) {
    out = NANO_ALPHABET[Number(value & 31n)] + out;
    value >>= 5n;
  }
  return out;
}

function base32Decode(text: string, byteLength: number): Uint8Array {
  let value = 0n;
  for (const char of text) {
    const index = NANO_ALPHABET.indexOf(char);
    if (index < 0) {
      throw new NanoAddressError('invalid-format');
    }
    value = (value << 5n) | BigInt(index);
  }
  const bytes = new Uint8Array(byteLength);
  for (let i = byteLength - 1; i >= 0; i--) {
    bytes[i] = Number(value & 255n);
    value >>= 8n;
  }
  if (value !== 0n) {
    throw new NanoAddressError('invalid-format');
  }
  return bytes;
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

async function checksum(publicKey: Uint8Array): Promise<Uint8Array> {
  return hexToBytes(await blake2b(publicKey, 40)).reverse();
}

export async function publicKeyToAddress(publicKeyHex: string, prefix: 'nano' | 'xrb' = 'nano'): Promise<string> {
  const hex = publicKeyHex.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new NanoAddressError('invalid-public-key');
  }
  const publicKey = hexToBytes(hex);
  return `${prefix}_${base32Encode(publicKey)}${base32Encode(await checksum(publicKey))}`;
}

export interface DecodedNanoAddress {
  prefix: string;
  publicKey: string;
  checksum: string;
  address: string;
}

export async function decodeAddress(input: string): Promise<DecodedNanoAddress> {
  const address = input.trim().toLowerCase();
  if (!ADDRESS_REGEX.test(address)) {
    throw new NanoAddressError('invalid-format');
  }
  const [prefix, body] = address.split('_');
  // 52 characters carry 260 bits: the first 4 must be zero, which the regex's [13] guarantees
  const publicKey = base32Decode(body.slice(0, 52), 32);
  const givenChecksum = base32Decode(body.slice(52), 5);
  const expected = await checksum(publicKey);
  if (bytesToHex(expected) !== bytesToHex(givenChecksum)) {
    throw new NanoAddressError('invalid-checksum');
  }
  return {
    prefix,
    publicKey: bytesToHex(publicKey),
    checksum: bytesToHex(givenChecksum),
    address: `nano_${body}`,
  };
}

// raw (integer string) -> XNO (decimal string), exact: no floating point
export function rawToXno(raw: string): string {
  const value = raw.trim();
  if (!/^\d+$/.test(value)) {
    throw new Error('raw must be a non-negative integer');
  }
  const amount = BigInt(value);
  const whole = amount / RAW_PER_XNO;
  const fraction = (amount % RAW_PER_XNO).toString().padStart(30, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

// XNO (decimal string, up to 30 decimals) -> raw (integer string), exact
export function xnoToRaw(xno: string): string {
  const value = xno.trim();
  const match = /^(\d*)(?:\.(\d{0,30}))?$/.exec(value);
  if (!match || value === '' || value === '.') {
    throw new Error('XNO amount must be a non-negative number with at most 30 decimals');
  }
  const whole = BigInt(match[1] || '0');
  const fraction = BigInt((match[2] ?? '').padEnd(30, '0'));
  return (whole * RAW_PER_XNO + fraction).toString();
}

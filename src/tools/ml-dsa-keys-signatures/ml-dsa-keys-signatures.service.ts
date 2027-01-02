import { ml_dsa44, ml_dsa65, ml_dsa87 } from '@noble/post-quantum/ml-dsa.js';
import { Base64 } from 'js-base64';

// The last byte of each algorithm's OID, 2.16.840.1.101.3.4.3.x (RFC 9881).
const parameterSets = {
  'ML-DSA-44': { oid: 17, dsa: ml_dsa44 },
  'ML-DSA-65': { oid: 18, dsa: ml_dsa65 },
  'ML-DSA-87': { oid: 19, dsa: ml_dsa87 },
};

export type MlDsaParameterSet = keyof typeof parameterSets;
export const mlDsaParameterSets = Object.keys(parameterSets) as MlDsaParameterSet[];

const SEED_LENGTH = 32;

function derHeader(tag: number, length: number) {
  return length < 128 ? [tag, length] : [tag, 0x82, length >> 8, length & 0xff];
}

function algorithmIdentifier(oid: number) {
  return [0x30, 0x0b, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, oid];
}

// Everything in front of the key bytes. It only depends on the algorithm and the length.
function publicKeyPrefix(oid: number, length: number) {
  const algorithm = algorithmIdentifier(oid);
  const bitString = [...derHeader(0x03, length + 1), 0x00];
  return Uint8Array.from([
    ...derHeader(0x30, algorithm.length + bitString.length + length),
    ...algorithm,
    ...bitString,
  ]);
}

function privateKeyPrefix(oid: number, inner: number[], length: number) {
  const body = [0x02, 0x01, 0x00, ...algorithmIdentifier(oid), ...derHeader(0x04, inner.length + length), ...inner];
  return Uint8Array.from([...derHeader(0x30, body.length + length), ...body]);
}

function concat(...parts: Uint8Array[]) {
  return Uint8Array.from(parts.flatMap((part) => [...part]));
}

function isEqual(a: Uint8Array, b: Uint8Array) {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

function toPem(label: string, der: Uint8Array) {
  const lines = Base64.fromUint8Array(der).match(/.{1,64}/g) ?? [];
  return [`-----BEGIN ${label}-----`, ...lines, `-----END ${label}-----`].join('\n');
}

function fromPem(label: string, pem: string) {
  const body = new RegExp(`^\\s*-----BEGIN ${label}-----([A-Za-z0-9+/=\\s]+)-----END ${label}-----\\s*$`).exec(
    pem,
  )?.[1];
  if (!body) {
    throw new Error(`Not a PEM ${label.toLowerCase()}`);
  }
  return Base64.toUint8Array(body);
}

/** The key bytes, if the DER consists of exactly this prefix and that many bytes. */
function matchDer(der: Uint8Array, prefix: Uint8Array, length: number) {
  return der.length === prefix.length + length && isEqual(der.subarray(0, prefix.length), prefix)
    ? der.slice(prefix.length)
    : undefined;
}

function parsePublicKey(pem: string) {
  const der = fromPem('PUBLIC KEY', pem);
  for (const { oid, dsa } of Object.values(parameterSets)) {
    const length = dsa.lengths.publicKey!;
    const publicKey = matchDer(der, publicKeyPrefix(oid, length), length);
    if (publicKey) {
      return { dsa, publicKey };
    }
  }
  throw new Error('Not an ML-DSA public key');
}

/** Reads the three forms of RFC 9881: the seed, the expanded key, or both (what OpenSSL writes). */
function parsePrivateKey(pem: string) {
  const der = fromPem('PRIVATE KEY', pem);
  for (const { oid, dsa } of Object.values(parameterSets)) {
    const expandedLength = dsa.lengths.secretKey!;
    const expandedHeader = derHeader(0x04, expandedLength);

    const seed = matchDer(der, privateKeyPrefix(oid, [0x80, SEED_LENGTH], SEED_LENGTH), SEED_LENGTH);
    if (seed) {
      return { dsa, secretKey: dsa.keygen(seed).secretKey };
    }

    const secretKey = matchDer(der, privateKeyPrefix(oid, expandedHeader, expandedLength), expandedLength);
    if (secretKey) {
      return { dsa, secretKey };
    }

    const bothLength = 2 + SEED_LENGTH + expandedHeader.length + expandedLength;
    const both = matchDer(der, privateKeyPrefix(oid, derHeader(0x30, bothLength), bothLength), bothLength);
    if (both) {
      const keys = dsa.keygen(both.slice(2, 2 + SEED_LENGTH));
      const expected = concat(
        Uint8Array.of(0x04, SEED_LENGTH),
        both.subarray(2, 2 + SEED_LENGTH),
        Uint8Array.from(expandedHeader),
        keys.secretKey,
      );
      if (!isEqual(both, expected)) {
        throw new Error('The seed and the expanded key do not belong together');
      }
      return { dsa, secretKey: keys.secretKey };
    }
  }
  throw new Error('Not an ML-DSA private key');
}

export function generateKeyPair(
  parameterSet: MlDsaParameterSet,
  seed: Uint8Array = crypto.getRandomValues(new Uint8Array(SEED_LENGTH)),
) {
  const { oid, dsa } = parameterSets[parameterSet];
  const { publicKey } = dsa.keygen(seed);
  return {
    publicKey: toPem('PUBLIC KEY', concat(publicKeyPrefix(oid, publicKey.length), publicKey)),
    privateKey: toPem('PRIVATE KEY', concat(privateKeyPrefix(oid, [0x80, SEED_LENGTH], SEED_LENGTH), seed)),
  };
}

export function signMessage(message: string, privateKeyPem: string) {
  const { dsa, secretKey } = parsePrivateKey(privateKeyPem);
  return Base64.fromUint8Array(dsa.sign(new TextEncoder().encode(message), secretKey));
}

export function verifyMessage(message: string, signature: string, publicKeyPem: string) {
  const { dsa, publicKey } = parsePublicKey(publicKeyPem);
  const bytes = Base64.toUint8Array(signature.trim());
  return bytes.length === dsa.lengths.signature && dsa.verify(bytes, new TextEncoder().encode(message), publicKey);
}

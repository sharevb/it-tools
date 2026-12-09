import type { Buffer } from 'node:buffer';
import { parseCertificate, parsePrivateKey } from 'sshpk';

import type { Certificate, CertificateFormat, PrivateKey } from 'sshpk';

import * as forge from 'node-forge';
import jks from 'jks-js';

import { translate as t } from '@/plugins/i18n.plugin';

/** One converted certificate (with its key, when the input holds one). */
export interface ConvertedCertificate {
  alias: string;
  key: string | null;
  der: Buffer | null;
  pem: string | null;
  /** Issuer chain (intermediates up to the root) as PEM, when the input contains it. */
  chain: string[];
  /** The key is encrypted and could not be read with the given passphrase, so it is not paired with a certificate. */
  keyEncrypted?: boolean;
}

interface Grouping<C, K> {
  certificate?: C;
  key?: K;
  /** Issuers of the certificate (intermediates up to the root) found among the certificates. */
  chain: C[];
}

interface GroupingRules<C, K> {
  /** Whether `issuer` issued `subject`; never asked for a certificate and itself. */
  issued: (issuer: C, subject: C) => boolean;
  isSelfSigned: (certificate: C) => boolean;
  /** Ways to tell that a key belongs to a certificate, tried in this order for every key. */
  keyBelongsTo: Array<(key: K, certificate: C) => boolean>;
}

/**
 * Groups the certificates and private keys of one input (a PKCS#12 store, a PEM bundle) the way a user expects them:
 * one group per private key with its own certificate, and one per end-entity certificate without key, each with the
 * chain of issuers the input contains. Certificates that only issue other certificates of the input appear in those
 * chains rather than as groups of their own, whatever order the input lists them in.
 */
function groupCertificatesAndKeys<C, K>(certificates: C[], keys: K[], rules: GroupingRules<C, K>): Grouping<C, K>[] {
  const buildChain = (certificate: C) => {
    const chain: C[] = [];
    let current = certificate;
    while (!rules.isSelfSigned(current)) {
      const issuer = certificates.find(
        (candidate) => candidate !== current && !chain.includes(candidate) && rules.issued(candidate, current),
      );
      if (!issuer) {
        break;
      }
      chain.push(issuer);
      current = issuer;
    }
    return chain;
  };

  const groups: Grouping<C, K>[] = [];
  const paired = new Set<C>();
  for (const key of keys) {
    let certificate: C | undefined;
    for (const belongsTo of rules.keyBelongsTo) {
      certificate = certificates.find((candidate) => !paired.has(candidate) && belongsTo(key, candidate));
      if (certificate) {
        break;
      }
    }
    if (certificate) {
      paired.add(certificate);
    }
    groups.push({ certificate, key, chain: certificate ? buildChain(certificate) : [] });
  }

  for (const certificate of certificates) {
    const issuesOthers = certificates.some(
      (other) => other !== certificate && !rules.isSelfSigned(other) && rules.issued(certificate, other),
    );
    if (!paired.has(certificate) && !issuesOthers) {
      groups.push({ certificate, chain: buildChain(certificate) });
    }
  }
  return groups;
}

interface PemCertificate {
  text: string;
  parsed: Certificate;
  /** PKCS#12 localKeyId attribute, which ties a certificate to its key inside a store. */
  localKeyId?: string;
}

interface PemKey {
  text: string;
  /** Null when sshpk cannot read the key: encrypted without the right passphrase, or an unsupported algorithm. */
  parsed: PrivateKey | null;
  encrypted: boolean;
  localKeyId?: string;
}

/** Groups certificates and keys (see groupCertificatesAndKeys) using sshpk, which reads RSA as well as EC. */
function groupPemObjects(certificates: PemCertificate[], keys: PemKey[]): ConvertedCertificate[] {
  const fingerprintOf = (key: PrivateKey) => key.toPublic().fingerprint('sha256').toString();
  const groups = groupCertificatesAndKeys(certificates, keys, {
    issued: (issuer, subject) => {
      try {
        return subject.parsed.isSignedBy(issuer.parsed);
      } catch {
        return false;
      }
    },
    isSelfSigned: (certificate) => certificate.parsed.issuer.equals(certificate.parsed.subjects[0]),
    keyBelongsTo: [
      (key, certificate) => Boolean(key.localKeyId) && key.localKeyId === certificate.localKeyId,
      (key, certificate) =>
        Boolean(key.parsed) &&
        fingerprintOf(key.parsed!) === certificate.parsed.subjectKey.fingerprint('sha256').toString(),
    ],
  });

  return groups.map(({ certificate, key, chain }) => ({
    alias: getCommonName(certificate?.text) ?? '#default',
    // A key that was decrypted is handed out decrypted, like the keys of a PKCS#12 store.
    key: key ? (key.encrypted && key.parsed ? key.parsed.toString('pkcs8') : key.text) : null,
    keyEncrypted: Boolean(key?.encrypted && !key.parsed),
    der: certificate ? certificate.parsed.toBuffer('x509') : null,
    pem: certificate ? certificate.text : null,
    chain: chain.map((issuer) => issuer.text),
  }));
}

/**
 * Reads every certificate and private key of a PKCS#12 store. node-forge only opens and decrypts the store: it cannot
 * read EC keys, so every certificate and key is handed to sshpk as PEM and grouped like a PEM bundle, with the
 * store's localKeyId as the first way to pair a key with its certificate.
 */
function convertPKCS12ToPem(p12Der: forge.Bytes | forge.util.ByteBuffer, password: string): ConvertedCertificate[] {
  const p12Asn1 = forge.asn1.fromDer(p12Der, false);
  const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);
  const bagsOfType = (bagType: string) => p12.getBags({ bagType })[bagType] ?? [];
  const localKeyIdOf = (bag: forge.pkcs12.Bag): string | undefined => bag.attributes?.localKeyId?.[0];

  const certificates: PemCertificate[] = [];
  for (const bag of bagsOfType(forge.pki.oids.certBag)) {
    // forge keeps the raw ASN.1 of a certificate it cannot read itself.
    const text = bag.cert
      ? forge.pki.certificateToPem(bag.cert)
      : bag.asn1
        ? forge.pem.encode({ type: 'CERTIFICATE', body: forge.asn1.toDer(bag.asn1).getBytes() })
        : null;
    if (text) {
      try {
        certificates.push({ text, parsed: parseCertificate(text, 'pem'), localKeyId: localKeyIdOf(bag) });
      } catch {}
    }
  }

  const keys: PemKey[] = [];
  for (const bag of [...bagsOfType(forge.pki.oids.pkcs8ShroudedKeyBag), ...bagsOfType(forge.pki.oids.keyBag)]) {
    // Likewise for keys: bag.asn1 is the decrypted PrivateKeyInfo of e.g. an EC key.
    const text = bag.key
      ? forge.pki.privateKeyToPem(bag.key)
      : bag.asn1
        ? forge.pki.privateKeyInfoToPem(bag.asn1)
        : null;
    if (!text) {
      // Dropping a key silently would hand out a certificate without its key.
      throw new TypeError(t('tools.ssl-cert-converter.text.unable-to-get-private-key'));
    }
    let parsed: PrivateKey | null = null;
    try {
      parsed = parsePrivateKey(text, 'pem');
    } catch {}
    keys.push({ text, parsed, encrypted: false, localKeyId: localKeyIdOf(bag) });
  }

  const entries = groupPemObjects(certificates, keys);
  if (!entries.length) {
    throw new TypeError(t('tools.ssl-cert-converter.text.unable-to-get-private-key'));
  }
  return entries;
}

const PEM_BLOCK = /-----BEGIN ([A-Z0-9 ]+)-----[\s\S]*?-----END \1-----/g;

/** Ciphers of the DEK-Info header of a traditional encrypted PEM key ("Proc-Type: 4,ENCRYPTED"), with their key size. */
const LEGACY_PEM_CIPHERS: Record<string, { algorithm: forge.cipher.Algorithm; keySize: number }> = {
  'DES-CBC': { algorithm: 'DES-CBC', keySize: 8 },
  'DES-EDE3-CBC': { algorithm: '3DES-CBC', keySize: 24 },
  'AES-128-CBC': { algorithm: 'AES-CBC', keySize: 16 },
  'AES-192-CBC': { algorithm: 'AES-CBC', keySize: 24 },
  'AES-256-CBC': { algorithm: 'AES-CBC', keySize: 32 },
};

/**
 * The key of a traditional encrypted PEM key: OpenSSL's EVP_BytesToKey with MD5 and one iteration, salted with the
 * first 8 bytes of the IV.
 */
function deriveLegacyPemKey(password: string, salt: string, keySize: number): string {
  let derived = '';
  let block = '';
  while (derived.length < keySize) {
    block = forge.md.md5
      .create()
      .update(block + forge.util.encodeUtf8(password) + salt)
      .digest()
      .getBytes();
    derived += block;
  }
  return derived.substring(0, keySize);
}

/**
 * Decrypts an encrypted PEM private key, PKCS#8 ("ENCRYPTED PRIVATE KEY") or traditional ("Proc-Type: 4,ENCRYPTED"),
 * into unencrypted PEM, or returns null when the passphrase is wrong or the encryption is not supported.
 *
 * sshpk can decrypt these keys too, but with a wrong passphrase it throws from a stream error event, outside of any
 * try/catch, so node-forge decrypts and sshpk only ever reads the result.
 */
function decryptPemKey(block: string, password: string): string | null {
  try {
    const [message] = forge.pem.decode(block);
    if (!message) {
      return null;
    }
    if (message.type === 'ENCRYPTED PRIVATE KEY') {
      const keyInfo = forge.pki.decryptPrivateKeyInfo(
        forge.pki.encryptedPrivateKeyFromPem(block),
        forge.util.encodeUtf8(password),
      );
      return keyInfo ? forge.pki.privateKeyInfoToPem(keyInfo) : null;
    }
    const cipher = message.dekInfo && LEGACY_PEM_CIPHERS[message.dekInfo.algorithm];
    if (!cipher || !message.dekInfo?.parameters) {
      return null;
    }
    const iv = forge.util.hexToBytes(message.dekInfo.parameters);
    const decipher = forge.cipher.createDecipher(
      cipher.algorithm,
      deriveLegacyPemKey(password, iv.substring(0, 8), cipher.keySize),
    );
    decipher.start({ iv });
    decipher.update(forge.util.createBuffer(message.body));
    if (!decipher.finish()) {
      return null;
    }
    return forge.pem.encode({ type: message.type, body: decipher.output.getBytes() });
  } catch {
    return null;
  }
}

/**
 * Reads the certificates and private keys of PEM text (a bundle, a fullchain file, a key next to its certificate) and
 * groups them like a PKCS#12 store. Text outside the PEM blocks, such as OpenSSL's "Bag Attributes", is ignored.
 */
function convertPemBundle(text: string, password: string): ConvertedCertificate[] | null {
  const certificates: PemCertificate[] = [];
  const keys: PemKey[] = [];
  for (const [block, label] of text.replace(/\r\n/g, '\n').matchAll(PEM_BLOCK)) {
    if (label === 'CERTIFICATE' || label === 'X509 CERTIFICATE') {
      try {
        certificates.push({ text: `${block}\n`, parsed: parseCertificate(block, 'pem') });
      } catch {}
    } else if (label!.endsWith('PRIVATE KEY')) {
      const encrypted = label === 'ENCRYPTED PRIVATE KEY' || block.includes('Proc-Type: 4,ENCRYPTED');
      const readable = encrypted ? (password ? decryptPemKey(block, password) : null) : block;
      let parsed: PrivateKey | null = null;
      try {
        parsed = readable ? parsePrivateKey(readable, 'pem') : null;
      } catch {}
      keys.push({ text: `${block}\n`, parsed, encrypted });
    }
  }

  const entries = groupPemObjects(certificates, keys);
  return entries.length ? entries : null;
}

/** Whether binary input is in fact PEM text, e.g. an uploaded .pem or .crt file. */
function containsPem(input: Buffer) {
  return input.toString('latin1').includes('-----BEGIN ');
}

/** Common Name (CN) of the subject of a PEM certificate, or null when it has none or cannot be parsed. */
export function getCommonName(pemCertificate: string | null | undefined): string | null {
  if (!pemCertificate) {
    return null;
  }
  try {
    const commonName = parseCertificate(pemCertificate, 'pem').subjects[0]?.get('cn');
    return typeof commonName === 'string' && commonName ? commonName : null;
  } catch {
    return null;
  }
}

/**
 * Converts any supported input. PEM text goes through the same path whether it was pasted or uploaded, so a bundle
 * gives the same result either way.
 */
export function convertCertificates(
  inputKeyOrCertificateValue: string | Buffer,
  password: string,
): ConvertedCertificate[] | null {
  const pemText =
    typeof inputKeyOrCertificateValue === 'string'
      ? inputKeyOrCertificateValue
      : containsPem(inputKeyOrCertificateValue)
        ? inputKeyOrCertificateValue.toString('utf8')
        : null;
  if (pemText?.includes('-----BEGIN ')) {
    return convertPemBundle(pemText, password);
  }
  return convertCertificate(inputKeyOrCertificateValue, password);
}

export function convertCertificate(
  inputKeyOrCertificateValue: string | Buffer,
  password: string,
): ConvertedCertificate[] | null {
  const canParse = (value: any, parseFunction: (value: any) => any) => {
    try {
      return parseFunction(value);
    } catch (e: any) {
      // console.log(e);
      return null;
    }
  };

  const cert = canParse(inputKeyOrCertificateValue, (value) => {
    for (const format of ['openssh', 'pem', 'x509']) {
      try {
        return parseCertificate(value, format as CertificateFormat);
      } catch {}
    }
    return null;
  }) as Certificate;
  if (cert) {
    return [
      {
        alias: '#default',
        key: null,
        der: canParse(cert, (c) => c.toBuffer('x509')),
        pem: cert.toString('pem'),
        chain: [],
      },
    ];
  }

  const pkcs12 = canParse(inputKeyOrCertificateValue, (value) => {
    return convertPKCS12ToPem(forge.util.createBuffer(value, 'raw'), password);
  }) as ConvertedCertificate[] | null;
  if (pkcs12) {
    return pkcs12;
  }

  const parsedJKS = canParse(inputKeyOrCertificateValue, (value) => {
    return jks.toPem(value, password);
  });
  if (parsedJKS) {
    return Object.entries(parsedJKS).map(([k, v]) => {
      if (typeof v === 'string') {
        return {
          alias: k,
          key: null,
          der: canParse(v, (pemCert) => parseCertificate(pemCert, 'pem').toBuffer('x509')),
          pem: v,
          chain: [],
        };
      }
      const { cert, key } = v as { cert: string; key: string };
      return {
        alias: k,
        key,
        der: canParse(cert, (pemCert) => parseCertificate(pemCert, 'pem').toBuffer('x509')),
        pem: cert,
        chain: [],
      };
    });
  }

  return null;
}

/**
 * Base name (without extension) for the downloaded files of one converted entry.
 * Entries without a meaningful alias (a bare certificate is reported as `#default`) are named after
 * the uploaded file instead. Characters that are not safe in file names (e.g. `*` in a wildcard CN)
 * are replaced by `_`.
 */
export function getDownloadBaseName(alias: string | null | undefined, sourceFileName?: string | null) {
  const fromSourceFile = sourceFileName?.replace(/\.[^.]*$/, '');
  const name = alias && alias !== '#default' ? alias : fromSourceFile || 'certificate';
  return name.trim().replace(/[^\w.-]+/g, '_') || 'certificate';
}

import type { Buffer } from 'node:buffer';
import { parseCertificate } from 'sshpk';

import type { Certificate, CertificateFormat } from 'sshpk';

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
}

interface Pkcs12Entry {
  commonName: string | undefined;
  pemCertificate: string | null;
  pemKey: string | null;
  /** Issuer chain of the certificate (intermediates up to the root) as far as the store contains it, as PEM. */
  pemChain: string[];
}

function sameLocalKeyId(a: forge.pkcs12.Bag, b: forge.pkcs12.Bag) {
  const idA = a.attributes?.localKeyId?.[0];
  const idB = b.attributes?.localKeyId?.[0];
  return Boolean(idA) && idA === idB;
}

function keyMatchesCertificate(key: forge.pki.PrivateKey, certificate: forge.pki.Certificate) {
  const publicKey = certificate.publicKey as Partial<forge.pki.rsa.PublicKey>;
  const privateKey = key as Partial<forge.pki.rsa.PrivateKey>;
  return Boolean(publicKey.n && privateKey.n && publicKey.n.equals(privateKey.n));
}

function isSelfSigned(certificate: forge.pki.Certificate) {
  return certificate.isIssuer(certificate);
}

/** Follows the issuers of a certificate through the given candidates, stopping at a self-signed one. */
function buildChain(certificate: forge.pki.Certificate, candidates: forge.pki.Certificate[]) {
  const chain: forge.pki.Certificate[] = [];
  let current = certificate;
  while (!isSelfSigned(current)) {
    const issuer = candidates.find(
      (candidate) => candidate !== current && !chain.includes(candidate) && candidate.issued(current),
    );
    if (!issuer) {
      break;
    }
    chain.push(issuer);
    current = issuer;
  }
  return chain;
}

/**
 * Reads every certificate and private key of a PKCS#12 store. Each private key is paired with its certificate (by
 * localKeyId, else by public key), and every end-entity certificate gets the issuer chain the store contains.
 * Certificates that only issue other certificates of the store appear in those chains, not as entries of their own.
 */
function convertPKCS12ToPem(p12base64: forge.Bytes | forge.util.ByteBuffer, password: string): Pkcs12Entry[] {
  const p12Asn1 = forge.asn1.fromDer(p12base64, false);
  const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);

  const certificateBags = (p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ?? []).filter(
    (bag) => bag.cert,
  );
  const keyBags = [
    ...(p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] ?? []),
    ...(p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] ?? []),
  ];
  if (keyBags.some((bag) => !bag.key)) {
    // node-forge only reads RSA keys; dropping one silently would hand out a certificate without its key.
    throw new TypeError(t('tools.ssl-cert-converter.text.unable-to-get-private-key'));
  }

  const certificates = certificateBags.map((bag) => bag.cert!);
  const toEntry = (certificate: forge.pki.Certificate | undefined, key: forge.pki.PrivateKey | null): Pkcs12Entry => ({
    commonName: certificate?.subject.getField('CN')?.value,
    pemCertificate: certificate ? forge.pki.certificateToPem(certificate) : null,
    pemKey: key ? forge.pki.privateKeyToPem(key) : null,
    pemChain: certificate ? buildChain(certificate, certificates).map((c) => forge.pki.certificateToPem(c)) : [],
  });

  const entries: Pkcs12Entry[] = [];
  const pairedCertificates = new Set<forge.pki.Certificate>();
  for (const keyBag of keyBags) {
    const certificateBag =
      certificateBags.find((bag) => !pairedCertificates.has(bag.cert!) && sameLocalKeyId(bag, keyBag)) ??
      certificateBags.find(
        (bag) => !pairedCertificates.has(bag.cert!) && keyMatchesCertificate(keyBag.key!, bag.cert!),
      );
    if (certificateBag) {
      pairedCertificates.add(certificateBag.cert!);
    }
    entries.push(toEntry(certificateBag?.cert ?? undefined, keyBag.key!));
  }

  // Certificates without a key: only the end-entity ones, the issuers among them already show up in a chain.
  for (const certificate of certificates) {
    const issuesOthers = certificates.some(
      (other) => other !== certificate && !isSelfSigned(other) && certificate.issued(other),
    );
    if (!pairedCertificates.has(certificate) && !issuesOthers) {
      entries.push(toEntry(certificate, null));
    }
  }

  if (!entries.length) {
    throw new TypeError(t('tools.ssl-cert-converter.text.unable-to-get-private-key'));
  }
  return entries;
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

export function convertCertificates(inputKeyOrCertificateValue: string | Buffer, password: string) {
  if (typeof inputKeyOrCertificateValue !== 'string') {
    return convertCertificate(inputKeyOrCertificateValue, password);
  }
  const parts = inputKeyOrCertificateValue
    .toString()
    .trim()
    .split(/(-----BEGIN [^-]+-----\n)/)
    .filter((s) => s !== '');
  if (!parts.length) {
    return convertCertificate(inputKeyOrCertificateValue, password);
  }
  let parsedPEMs: ConvertedCertificate[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const pemPart = parts[i] + parts[i + 1];
    parsedPEMs = [...parsedPEMs, ...(convertCertificate(pemPart, password) || [])];
  }
  return parsedPEMs;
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
  }) as Pkcs12Entry[] | null;
  if (pkcs12) {
    return pkcs12.map((entry) => ({
      alias: entry.commonName || '#default',
      key: entry.pemKey,
      der: canParse(entry.pemCertificate, (pemCert) => parseCertificate(pemCert, 'pem').toBuffer('x509')),
      pem: entry.pemCertificate,
      chain: entry.pemChain,
    }));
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

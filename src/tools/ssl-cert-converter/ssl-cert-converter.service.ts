import type { Buffer } from 'node:buffer';
import { parseCertificate } from 'sshpk';

import type { Certificate, CertificateFormat } from 'sshpk';

import * as forge from 'node-forge';
import jks from 'jks-js';

import { translate as t } from '@/plugins/i18n.plugin';

function convertPKCS12ToPem(p12base64: forge.Bytes | forge.util.ByteBuffer, password: string) {
  const p12Asn1 = forge.asn1.fromDer(p12base64, false);
  const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);

  const pemKey = getKeyFromP12(p12);
  const { pemCertificate, commonName } = getCertificateFromP12(p12);

  return { pemKey, pemCertificate, commonName };
}

function getKeyFromP12(p12: forge.pkcs12.Pkcs12Pfx) {
  const keyData = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag });
  let pkcs8Key = keyData[forge.pki.oids.pkcs8ShroudedKeyBag]![0];

  if (!pkcs8Key) {
    pkcs8Key = keyData[forge.pki.oids.keyBag]![0];
  }

  if (!pkcs8Key?.key) {
    throw new TypeError(t('tools.ssl-cert-converter.text.unable-to-get-private-key'));
  }

  return forge.pki.privateKeyToPem(pkcs8Key.key);
}

function getCertificateFromP12(p12: any) {
  const certData = p12.getBags({ bagType: forge.pki.oids.certBag });
  const certificate = certData[forge.pki.oids.certBag][0];

  const pemCertificate = forge.pki.certificateToPem(certificate.cert);
  // attributes[0] is the first RDN of the subject, which is usually the country (C), not the CN.
  const commonName: string | undefined = certificate.cert.subject.getField('CN')?.value;
  return { pemCertificate, commonName };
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
  let parsedPEMs: Array<{
    alias: string;
    key: string;
    der: Certificate;
    pem: string;
  }> = [];
  for (let i = 0; i < parts.length; i += 2) {
    const pemPart = parts[i] + parts[i + 1];
    parsedPEMs = [...parsedPEMs, ...(convertCertificate(pemPart, password) || [])];
  }
  return parsedPEMs;
}

export function convertCertificate(inputKeyOrCertificateValue: string | Buffer, password: string) {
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
      },
    ];
  }

  const pkcs12 = canParse(inputKeyOrCertificateValue, (value) => {
    return convertPKCS12ToPem(forge.util.createBuffer(value, 'raw'), password);
  });
  if (pkcs12) {
    return [
      {
        alias: pkcs12.commonName || '#default',
        key: pkcs12.pemKey,
        der: canParse(pkcs12.pemCertificate, (pemCert) => parseCertificate(pemCert, 'pem').toBuffer('x509')),
        pem: pkcs12.pemCertificate,
      },
    ];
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
        };
      }
      const { cert, key } = v as { cert: string; key: string };
      return {
        alias: k,
        key,
        der: canParse(cert, (pemCert) => parseCertificate(pemCert, 'pem').toBuffer('x509')),
        pem: cert,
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

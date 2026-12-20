import { Buffer } from 'node:buffer';
import { md } from 'node-forge';
import { parseCertificate } from 'sshpk';

function readTextCertificates(input: string) {
  // Strings copied from JSON or environment variables can contain escaped line endings.
  const text = /[\r\n]/.test(input) ? input : input.replace(/(?:\\r)?\\n/g, '\n');
  if (!text.trimStart().startsWith('-----BEGIN CERTIFICATE-----')) {
    return [readCertificate(decodeBase64(text))];
  }
  return text
    .trim()
    .split(/(?=-----BEGIN CERTIFICATE-----)/)
    .map((block) => readCertificate(decodePem(block)));
}

function decodePem(input: string) {
  const match = input.trim().match(/^-----BEGIN CERTIFICATE-----([A-Za-z0-9+/=\s]+)-----END CERTIFICATE-----$/);
  if (!match) {
    throw new Error('Expected a PEM certificate');
  }
  return decodeBase64(match[1]);
}

function decodeBase64(input: string) {
  const base64 = input.replace(/\s/g, '');
  const der = Buffer.from(base64, 'base64');
  if (der.toString('base64') !== base64) {
    throw new Error('Invalid certificate encoding');
  }
  return der;
}

export function readCertificates(input: string | ArrayBuffer) {
  // A DER certificate starts with the ASN.1 SEQUENCE tag.
  if (typeof input !== 'string' && new Uint8Array(input)[0] !== 0x30) {
    input = new TextDecoder().decode(input);
  }
  const certificates =
    typeof input === 'string' ? readTextCertificates(input.trim()) : [readCertificate(Buffer.from(input))];

  const subjects = new Map<string, number[]>();
  certificates.forEach(({ subject }, index) => {
    const positions = subjects.get(subject) ?? [];
    positions.push(index + 1);
    subjects.set(subject, positions);
  });

  return certificates.map((fields) => ({
    fields,
    issuerMatches: subjects.get(fields.issuer) ?? [],
  }));
}

function readCertificate(der: Buffer) {
  const pem = `-----BEGIN CERTIFICATE-----\n${der.toString('base64')}\n-----END CERTIFICATE-----`;
  const cert = parseCertificate(pem, 'pem');
  const [subject, ...otherSubjects] = cert.subjects;
  const digest = md.sha256.create().update(der.toString('binary')).digest().toHex();

  // sshpk leaves the current milliseconds on certificate dates, which have second precision.
  cert.validFrom.setUTCMilliseconds(0);
  cert.validUntil.setUTCMilliseconds(0);

  return {
    commonName: subject.cn,
    subject: subject.toString(),
    issuer: cert.issuer.toString(),
    otherNames: otherSubjects.map((name) => name.hostname || name.email || name.toString()).join('\n'),
    validFrom: cert.validFrom.toISOString(),
    validUntil: cert.validUntil.toISOString(),
    serial: cert.serial.toString('hex').toUpperCase(),
    publicKey: [cert.subjectKey.type.toUpperCase(), cert.subjectKey.curve || cert.subjectKey.size].join(' '),
    fingerprint: digest.toUpperCase().match(/../g)?.join(':'),
  };
}

// Use the same one-based numbers as the detail cards. Stop at ambiguous names
// instead of choosing a parent, and visit each link only once, even in a cycle.
export function certificatePaths(certificates: { issuerMatches: number[] }[]) {
  const parents = certificates.map(({ issuerMatches }, index) =>
    issuerMatches.includes(index + 1) ? [] : issuerMatches,
  );
  const issuers = new Set(parents.flat());
  const numbers = certificates.map((_, index) => index + 1);
  const leaves = numbers.filter((number) => !issuers.has(number));
  const visited = new Set<number>();
  const paths: number[][][] = [];

  // The second pass covers cycles and branches above ambiguous matches.
  for (const start of [...leaves, ...numbers]) {
    const path = [[start]];
    let current = start;
    while (!visited.has(current) && parents[current - 1].length) {
      visited.add(current);
      const matches = parents[current - 1];
      path.push(matches);
      if (matches.length !== 1) {
        break;
      }
      current = matches[0];
    }
    if (path.length > 1) {
      paths.push(path);
    }
  }
  return paths;
}

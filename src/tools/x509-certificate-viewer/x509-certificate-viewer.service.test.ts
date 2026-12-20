import { describe, expect, it } from 'vitest';
import chain from './chain.test.pem?raw';
import { certificatePaths, readCertificates } from './x509-certificate-viewer.service';

const pem = `
-----BEGIN CERTIFICATE-----
MIIBuzCCAWGgAwIBAgIBezAKBggqhkjOPQQDAjAoMRQwEgYDVQQDDAtleGFtcGxl
Lm9yZzEQMA4GA1UECgwHRXhhbXBsZTAeFw0yNjEyMTgxMjUxNTZaFw0yNzAxMTcx
MjUxNTZaMCgxFDASBgNVBAMMC2V4YW1wbGUub3JnMRAwDgYDVQQKDAdFeGFtcGxl
MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEGb0y7QO3+C57H/8if9C+qDy+KLw6
4q+m+91regMcFSjsnp4c23K6PVKkfr3FGLX3rLhQsJPeXqiLKyXPJfBa2aN8MHow
HQYDVR0OBBYEFOBsTwhjMGKx/kG0R4lMXUhkprivMB8GA1UdIwQYMBaAFOBsTwhj
MGKx/kG0R4lMXUhkprivMA8GA1UdEwEB/wQFMAMBAf8wJwYDVR0RBCAwHoILZXhh
bXBsZS5vcmeCD3d3dy5leGFtcGxlLm9yZzAKBggqhkjOPQQDAgNIADBFAiAhHtuZ
29bNRX8bzdtw7NuljFstHFW/lblXDSxXMuTEFgIhANwTPcXzK2lIvP1v/kU6QRqe
y1Ze5BOZEDtf1gcY1hL8
-----END CERTIFICATE-----
`;

describe('readCertificates', () => {
  it('reads the identity, validity and fingerprint from pasted PEM and uploaded PEM or DER', () => {
    const der = Uint8Array.from(atob(pem.trim().split('\n').slice(1, -1).join('')), (char) => char.charCodeAt(0));
    const expected = {
      commonName: 'example.org',
      issuer: 'CN=example.org, O=Example',
      subject: 'CN=example.org, O=Example',
      otherNames: 'example.org\nwww.example.org',
      serial: '7B',
      publicKey: 'ECDSA nistp256',
      validFrom: '2026-12-18T12:51:56.000Z',
      validUntil: '2027-01-17T12:51:56.000Z',
      fingerprint: '63:95:40:E4:9D:4E:88:B9:CC:A3:E6:97:AA:09:32:1A:3E:66:25:C2:13:34:E2:60:A9:60:C3:A4:C2:54:09:BD',
    };
    expect(readCertificates(pem)).toEqual([{ fields: expected, issuerMatches: [1] }]);
    expect(readCertificates(new TextEncoder().encode(pem).buffer)).toEqual([{ fields: expected, issuerMatches: [1] }]);
    expect(readCertificates(der.buffer)).toEqual([{ fields: expected, issuerMatches: [1] }]);
  });

  it('reads bare single-line Base64 from pasted text and files', () => {
    const base64 = pem.trim().split('\n').slice(1, -1).join('');
    expect(readCertificates(base64)).toEqual(readCertificates(pem));
    expect(readCertificates(new TextEncoder().encode(base64).buffer)).toEqual(readCertificates(pem));
    expect(() => readCertificates(base64 + '!')).toThrow();
  });

  it.each(['\\n', '\\r\\n'])('expands literal %s in single-line certificates and chains', (ending) => {
    const escaped = chain.replaceAll('\n', ending);
    expect(readCertificates(escaped)).toEqual(readCertificates(chain));
    expect(readCertificates(new TextEncoder().encode(escaped).buffer)).toEqual(readCertificates(chain));
    const body = pem.trim().split('\n').slice(1, -1).join(ending);
    expect(readCertificates(body)).toEqual(readCertificates(pem));
    expect(readCertificates(escaped + '\n')).toEqual(readCertificates(chain));
    const padded = '\r\n' + body + ending + '\n\n';
    expect(readCertificates(padded)).toEqual(readCertificates(pem));
    expect(readCertificates(new TextEncoder().encode(padded).buffer)).toEqual(readCertificates(pem));
    expect(() => readCertificates(pem.trim().replace('\n', ending))).toThrow();
  });

  it('links certificates by issuer name in pasted and uploaded chains', () => {
    const bundle = chain.replaceAll('\n', '\r\n');
    const result = readCertificates(bundle);
    expect(result.map(({ fields }) => fields.commonName)).toEqual(['Leaf', 'Intermediate', 'Root']);
    expect(result.map(({ issuerMatches }) => issuerMatches)).toEqual([[2], [3], [3]]);
    expect(readCertificates(new TextEncoder().encode(bundle).buffer)).toEqual(result);
  });

  it('preserves input order and reports missing and ambiguous issuers', () => {
    const [leaf, intermediate] = chain.split(/(?=-----BEGIN CERTIFICATE-----)/);
    const result = readCertificates(intermediate + leaf + intermediate);
    expect(result.map(({ issuerMatches }) => issuerMatches)).toEqual([[], [1, 3], []]);
  });

  it.each([
    'invalid',
    pem + 'invalid',
    pem + pem.slice(0, -30),
    pem + pem.replaceAll('CERTIFICATE', 'PRIVATE KEY'),
    pem.replaceAll('CERTIFICATE', 'PRIVATE KEY'),
    new ArrayBuffer(4),
  ])('rejects invalid input even after a valid certificate', (input) => {
    expect(() => readCertificates(input)).toThrow();
  });
});

describe('certificatePaths', () => {
  it('links leaf to root even when the bundle is reversed', () => {
    const reversed = chain
      .split(/(?=-----BEGIN CERTIFICATE-----)/)
      .reverse()
      .join('');
    expect(certificatePaths(readCertificates(reversed))).toEqual([[[3], [2], [1]]]);
  });

  it('omits single certificates, self matches and disconnected certificates', () => {
    expect(certificatePaths(readCertificates(pem))).toEqual([]);
    expect(certificatePaths(readCertificates(pem + pem))).toEqual([]);
    expect(certificatePaths([{ issuerMatches: [] }, { issuerMatches: [2] }])).toEqual([]);
  });

  it('shows incomplete paths and groups ambiguous issuers without choosing one', () => {
    const [leaf, intermediate] = chain.split(/(?=-----BEGIN CERTIFICATE-----)/);
    expect(certificatePaths(readCertificates(leaf + intermediate))).toEqual([[[1], [2]]]);
    expect(certificatePaths(readCertificates(intermediate + leaf + intermediate))).toEqual([[[2], [1, 3]]]);
  });

  it('terminates circular issuer references', () => {
    expect(certificatePaths([{ issuerMatches: [2] }, { issuerMatches: [1] }])).toEqual([[[1], [2], [1]]]);
  });
});

export type KeyFormat = 'auto' | 'ssh' | 'rfc4716' | 'pem' | 'pkcs8';

export function detectFormat(key: string): KeyFormat {
  const text = key.trim();

  if (text.includes('BEGIN SSH2 PUBLIC KEY')) {
    return 'rfc4716';
  }

  if (text.startsWith('ssh-rsa') || text.startsWith('ssh-ed25519') || text.startsWith('ecdsa-sha2-')) {
    return 'ssh';
  }

  if (text.includes('BEGIN PUBLIC KEY') || text.includes('BEGIN RSA PUBLIC KEY')) {
    return 'pem';
  }

  if (text.includes('BEGIN PRIVATE KEY')) {
    return 'pkcs8';
  }

  throw new Error('Cannot detect key format');
}

export function rfc4716ToOpenSSH(rfc: string): string {
  const lines = rfc
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);

  const payload = lines.filter((line) => !line.startsWith('----') && !line.startsWith('Comment:')).join('');

  const blob = Buffer.from(payload, 'base64');

  const typeLength = blob.readUInt32BE(0);

  const type = blob.subarray(4, 4 + typeLength).toString();

  return `${type} ${payload}`;
}

export function openSSHToRFC4716(openssh: string): string {
  const parts = openssh.trim().split(/\s+/);

  if (parts.length < 2) {
    throw new Error('Invalid OpenSSH key');
  }

  const comment = parts.slice(2).join(' ');

  const base64 = parts[1];

  const output: string[] = ['---- BEGIN SSH2 PUBLIC KEY ----'];

  if (comment) {
    output.push(`Comment: "${comment}"`);
  }

  for (let i = 0; i < base64.length; i += 72) {
    output.push(base64.slice(i, i + 72));
  }

  output.push('---- END SSH2 PUBLIC KEY ----');

  return output.join('\n');
}

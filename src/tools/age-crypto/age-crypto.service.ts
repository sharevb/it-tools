import { Decrypter, Encrypter, armor, generateX25519Identity, identityToRecipient } from 'age-encryption';

const ARMOR_HEADER = '-----BEGIN AGE ENCRYPTED FILE-----';

/** One key per line. Blank lines and # comments are skipped, as in the key files age writes. */
function parseKeys(keys: string): string[] {
  return keys
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
}

export async function generateKeys(): Promise<{ privateKey: string; publicKey: string }> {
  const privateKey = await generateX25519Identity();
  return { privateKey, publicKey: await identityToRecipient(privateKey) };
}

export async function encrypt(publicKeys: string, content: Uint8Array | string): Promise<Uint8Array> {
  const encrypter = new Encrypter();
  parseKeys(publicKeys).forEach((key) => encrypter.addRecipient(key));
  return encrypter.encrypt(content);
}

export async function encryptText(publicKeys: string, message: string): Promise<string> {
  return armor.encode(await encrypt(publicKeys, message));
}

export async function decrypt(privateKeys: string, content: Uint8Array): Promise<Uint8Array> {
  const decrypter = new Decrypter();
  parseKeys(privateKeys).forEach((key) => decrypter.addIdentity(key));

  // age can also write files in its text format
  const start = new TextDecoder().decode(content.subarray(0, ARMOR_HEADER.length));
  return decrypter.decrypt(start === ARMOR_HEADER ? armor.decode(new TextDecoder().decode(content)) : content);
}

export async function decryptText(privateKeys: string, encrypted: string): Promise<string> {
  return new TextDecoder().decode(await decrypt(privateKeys, new TextEncoder().encode(encrypted.trim())));
}

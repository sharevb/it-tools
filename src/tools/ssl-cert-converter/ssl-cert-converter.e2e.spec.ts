import { readFile } from 'node:fs/promises';
import { type Page, expect, test } from '@playwright/test';
import { pemFiles, pkcs12Password, pkcs12Stores } from './ssl-cert-converter.fixtures';

// Self-signed throwaway certificate (CN=it-tools-e2e), only used as test input.
const certificatePem = `-----BEGIN CERTIFICATE-----
MIIBhTCCASugAwIBAgIUO0hzqpwKm0YvB1IEbRESnFq3J90wCgYIKoZIzj0EAwIw
FzEVMBMGA1UEAwwMaXQtdG9vbHMtZTJlMCAXDTI2MTIwOTA5MTcyNFoYDzIxMjYx
MTE1MDkxNzI0WjAXMRUwEwYDVQQDDAxpdC10b29scy1lMmUwWTATBgcqhkjOPQIB
BggqhkjOPQMBBwNCAATiGp9U9zYfTKRj1wVyaa7UbFCVpobPK9XX1YPISPiuSyI9
wtc8TMnVlzXjSX104wePzCSfQ2td+Shi17dtPGqro1MwUTAdBgNVHQ4EFgQUZx8R
5fywuWCE8o13rVP6nMK8iC0wHwYDVR0jBBgwFoAUZx8R5fywuWCE8o13rVP6nMK8
iC0wDwYDVR0TAQH/BAUwAwEB/zAKBggqhkjOPQQDAgNIADBFAiEA/MGltwpY8zd9
/gmYVsK7k9VGdgGanHCe7OIkULACIsUCICRrISbKw+qHmnxvf3OCH9V8XZka3Bxu
0sgIOjpM9iFh
-----END CERTIFICATE-----
`;

// Throwaway PKCS#12 store (OpenSSL 3 defaults: AES-256-CBC/PBKDF2) with an RSA key for CN=rsa.example.com,
// password "RG9Ob3RVc2VUaGlzU2VjcmV0". Only used as test input.
const pkcs12Base64 =
  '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';

test.describe('Tool - SSL Certificate converter', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/ssl-cert-converter');
  });

  async function downloadAs(page: Page, blockId: string, extension?: string) {
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId(`download-${blockId}`).click();
    if (extension) {
      await page.getByText(extension, { exact: true }).click();
    }
    return (await downloadPromise).suggestedFilename();
  }

  test('Has correct title', async ({ page }) => {
    await expect(page).toHaveTitle('SSL Certificate converter - IT Tools');
  });

  test('Shows the loaded file and its certificate under its common name', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles({
      name: 'server.pem',
      mimeType: 'application/x-pem-file',
      buffer: Buffer.from(certificatePem),
    });

    const status = page.getByTestId('status');
    await expect(status).toContainText('File loaded: server.pem');
    await expect(status).toContainText('1 certificate found');
    await expect(page.getByTestId('certificate-title')).toHaveText('it-tools-e2e');

    await expect(page.getByTestId('block-certificate-pem')).toBeVisible();
    await expect(page.getByTestId('block-key-pem')).toHaveCount(0);

    expect(await downloadAs(page, 'certificate-pem', '.crt')).toBe('it-tools-e2e.crt');
    expect(await downloadAs(page, 'certificate-pem', '.pem')).toBe('it-tools-e2e.pem');
    expect(await downloadAs(page, 'certificate-pem', '.der')).toBe('it-tools-e2e.der');
  });

  test('Keeps the blocks collapsed until their header is clicked', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles({
      name: 'server.pem',
      mimeType: 'application/x-pem-file',
      buffer: Buffer.from(certificatePem),
    });

    const block = page.getByTestId('block-certificate-pem');
    const content = block.getByTestId('area-content');
    await expect(content).toBeHidden();

    await block.getByText('Certificate (PEM)', { exact: true }).click();
    await expect(content).toContainText('-----BEGIN CERTIFICATE-----');

    // The buttons in the header must not toggle the block.
    await page.getByTestId('download-certificate-pem').click();
    await expect(content).toBeVisible();
  });

  test('Offers the certificate and key of a PKCS#12 store once the passphrase is entered', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles({
      name: 'store.p12',
      mimeType: 'application/x-pkcs12',
      buffer: Buffer.from(pkcs12Base64, 'base64'),
    });

    const status = page.getByTestId('status');
    await expect(status).toContainText('Could not read store.p12');

    await page.getByPlaceholder('Passphrase (for encrypted certificate/store)...').fill('RG9Ob3RVc2VUaGlzU2VjcmV0');
    await expect(status).toContainText('File loaded: store.p12');
    await expect(page.getByTestId('certificate-title')).toHaveText('rsa.example.com');

    expect(await downloadAs(page, 'certificate-pem', '.crt')).toBe('rsa.example.com.crt');
    expect(await downloadAs(page, 'key-pem', '.key')).toBe('rsa.example.com.key');
    expect(await downloadAs(page, 'key-pem', '.key.pem')).toBe('rsa.example.com.key.pem');
  });

  test('Shows every leaf of a PKCS#12 store with its chain', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles({
      name: 'bundle.pfx',
      mimeType: 'application/x-pkcs12',
      buffer: Buffer.from(pkcs12Stores.twoLeavesTwoKeys, 'base64'),
    });
    await page.getByPlaceholder('Passphrase (for encrypted certificate/store)...').fill(pkcs12Password);

    await expect(page.getByTestId('status')).toContainText('2 certificates found');
    await expect(page.getByTestId('certificate-title')).toHaveText(['www.example.com', 'mail.example.com']);

    const chainSummaries = page.getByTestId('summary-chain-pem');
    await page.getByText('Chain (2 certificates)').first().click();
    await expect(chainSummaries.first()).toHaveText('Test Intermediate CA → Test Root CA');

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('download-chain-pem').first().click();
    await page.getByText('.fullchain.pem', { exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('www.example.com.fullchain.pem');
    const fullChain = await readFile(await download.path(), 'utf8');
    expect(fullChain.match(/-----BEGIN CERTIFICATE-----/g)).toHaveLength(3);
  });

  test('Asks for the passphrase only when the input needs one', async ({ page }) => {
    const passphrase = page.getByPlaceholder('Passphrase (for encrypted certificate/store)...');
    await expect(passphrase).toBeHidden();
    await expect(page.getByText('Input', { exact: true })).toBeVisible();
    await expect(page.getByText('Please provide an input.', { exact: true })).toBeVisible();

    // A plain certificate needs no passphrase.
    await page.locator('input[type=file]').setInputFiles({
      name: 'server.pem',
      mimeType: 'application/x-pem-file',
      buffer: Buffer.from(certificatePem),
    });
    await expect(page.getByTestId('status')).toContainText('File loaded: server.pem');
    await expect(passphrase).toBeHidden();

    // An encrypted store cannot be read without one; from then on the field stays.
    await page.locator('input[type=file]').setInputFiles({
      name: 'store.p12',
      mimeType: 'application/x-pkcs12',
      buffer: Buffer.from(pkcs12Stores.leafWithChain, 'base64'),
    });
    await expect(page.getByTestId('status')).toContainText('Could not read store.p12');
    await passphrase.fill(pkcs12Password);
    await expect(page.getByTestId('status')).toContainText('File loaded: store.p12');
    await expect(passphrase).toBeVisible();

    await passphrase.fill('');
    await page.locator('input[type=file]').setInputFiles({
      name: 'server.pem',
      mimeType: 'application/x-pem-file',
      buffer: Buffer.from(certificatePem),
    });
    await expect(page.getByTestId('status')).toContainText('File loaded: server.pem');
    await expect(passphrase).toBeVisible();
  });

  test('Reads a PKCS#12 store with an EC key', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles({
      name: 'ec.pfx',
      mimeType: 'application/x-pkcs12',
      buffer: Buffer.from(pkcs12Stores.ecLeafWithChain, 'base64'),
    });
    await page.getByPlaceholder('Passphrase (for encrypted certificate/store)...').fill(pkcs12Password);

    await expect(page.getByTestId('status')).toContainText('1 certificate found · 1 private key');
    await expect(page.getByTestId('certificate-title')).toHaveText('ec.example.com');
    await expect(page.getByText('Chain (1 certificate)')).toBeVisible();
    expect(await downloadAs(page, 'key-pem', '.key')).toBe('ec.example.com.key');
  });

  test('Treats an uploaded PEM bundle the same as pasted text', async ({ page }) => {
    const bundle =
      pemFiles.rootCertificate + pemFiles.leafKey + pemFiles.leafCertificate + pemFiles.intermediateCertificate;

    const expectGrouped = async () => {
      await expect(page.getByTestId('status')).toContainText('1 certificate found · 1 private key');
      await expect(page.getByTestId('certificate-title')).toHaveText(['www.example.com']);
      await expect(page.getByTestId('block-key-pem')).toHaveCount(1);
      await expect(page.getByText('Chain (2 certificates)')).toBeVisible();
    };

    await page.locator('input[type=file]').setInputFiles({
      name: 'bundle.pem',
      mimeType: 'application/x-pem-file',
      buffer: Buffer.from(bundle),
    });
    await expectGrouped();

    await page.getByText('Content', { exact: true }).click();
    await page.getByPlaceholder('Your Certificate/Store...').fill(bundle);
    await expectGrouped();
  });

  test('Offers a private key on its own for download', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles({
      name: 'server.key',
      mimeType: 'application/x-pem-file',
      buffer: Buffer.from(pemFiles.leafKey),
    });

    await expect(page.getByTestId('status')).toContainText('1 private key');
    await expect(page.getByTestId('certificate-title')).toHaveText('Private key');
    expect(await downloadAs(page, 'key-pem', '.key')).toBe('server.key');
  });

  test('Explains an encrypted key until the passphrase is entered', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles({
      name: 'server.pem',
      mimeType: 'application/x-pem-file',
      buffer: Buffer.from(pemFiles.leafKeyEncrypted + pemFiles.leafCertificate),
    });

    await expect(page.getByTestId('certificate-title')).toHaveText(['Private key', 'www.example.com']);
    await page.getByTestId('block-key-pem').getByText('Key (PEM)', { exact: true }).click();
    await expect(page.getByTestId('summary-key-pem')).toContainText('This key is encrypted');

    await page.getByPlaceholder('Passphrase (for encrypted certificate/store)...').fill(pkcs12Password);
    await expect(page.getByTestId('certificate-title')).toHaveText(['www.example.com']);
    await expect(page.getByTestId('block-key-pem')).toHaveCount(1);
  });

  test('Converts pasted content', async ({ page }) => {
    await page.getByText('Content', { exact: true }).click();
    await page.getByPlaceholder('Your Certificate/Store...').fill(certificatePem);

    const status = page.getByTestId('status');
    await expect(status).toContainText('Content loaded');
    await expect(status).toContainText('1 certificate found');
    await expect(page.getByTestId('certificate-title')).toHaveText('it-tools-e2e');

    expect(await downloadAs(page, 'certificate-pem', '.crt')).toBe('it-tools-e2e.crt');
  });

  test('Reports pasted content that cannot be read', async ({ page }) => {
    await page.getByText('Content', { exact: true }).click();
    await page.getByPlaceholder('Your Certificate/Store...').fill('not a certificate');

    await expect(page.getByTestId('status')).toContainText('Could not read the content');
  });

  test('Reports a file that cannot be read', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles({
      name: 'garbage.bin',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('not a certificate'),
    });

    await expect(page.getByTestId('status')).toContainText('Could not read garbage.bin');
  });
});

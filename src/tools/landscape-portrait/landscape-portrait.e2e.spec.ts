import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// Dependency-free 6×4 and 4×6 solid-color PNGs (no fixture file, no PNG library — see brief).
const LANDSCAPE_6X4_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAYAAAAECAIAAAAiZtkUAAAAEUlEQVR4nGMI6DmBhhjIFQIAzZcnYfTiCBQAAAAASUVORK5CYII=',
  'base64',
);
const PORTRAIT_4X6_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAGCAIAAABrW6giAAAAEElEQVR4nGM4UWEDRwyUcgB7GSOhmaFuFQAAAABJRU5ErkJggg==',
  'base64',
);

function pngSize(buffer: Buffer) {
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

async function uploadPng(page: import('@playwright/test').Page, buffer: Buffer, name = 'photo.png') {
  await page.locator('input[type=file]').setInputFiles({ name, mimeType: 'image/png', buffer });
}

async function chooseOption(page: import('@playwright/test').Page, selectIndex: number, label: string) {
  await page.locator('.c-select-input').nth(selectIndex).click();
  await page.locator('.c-select-dropdown-option', { hasText: label }).click();
}

async function download(page: import('@playwright/test').Page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /download/i }).click(),
  ]);
  const path = await download.path();
  if (!path) {
    throw new Error('download produced no path');
  }
  return { suggestedFilename: download.suggestedFilename(), buffer: readFileSync(path) };
}

test.describe('Tool - Landscape ↔ Portrait', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/landscape-portrait');
  });

  test('Has correct title', async ({ page }) => {
    await expect(page).toHaveTitle('Landscape ↔ Portrait - IT Tools');
  });

  test('Converts a landscape photo to portrait by default', async ({ page }) => {
    await uploadPng(page, LANDSCAPE_6X4_PNG);
    const { suggestedFilename, buffer } = await download(page);
    expect(suggestedFilename).toBe('photo-portrait.png');
    expect(pngSize(buffer)).toEqual({ width: 4, height: 6 });
  });

  test('Converts a portrait photo to landscape by default', async ({ page }) => {
    await uploadPng(page, PORTRAIT_4X6_PNG);
    const { suggestedFilename, buffer } = await download(page);
    expect(suggestedFilename).toBe('photo-landscape.png');
    expect(pngSize(buffer)).toEqual({ width: 6, height: 4 });
  });

  test('Post ratio preset orients to the opposite of the source', async ({ page }) => {
    await uploadPng(page, LANDSCAPE_6X4_PNG);
    await chooseOption(page, 0, 'Post');
    const landscapeResult = await download(page);
    expect(pngSize(landscapeResult.buffer)).toEqual({ width: 1080, height: 1350 });

    await page.getByRole('button', { name: /change photo/i }).click();
    await uploadPng(page, PORTRAIT_4X6_PNG);
    await chooseOption(page, 0, 'Post');
    const portraitResult = await download(page);
    expect(pngSize(portraitResult.buffer)).toEqual({ width: 1350, height: 1080 });
  });

  test('Each fill mode downloads a full-size result with no decode error', async ({ page }) => {
    await uploadPng(page, LANDSCAPE_6X4_PNG);

    for (const label of ['Blurred photo', 'Solid colors', 'Stretched edges', 'Nothing (crop to fill)']) {
      await chooseOption(page, 1, label);
      const { buffer } = await download(page);
      expect(pngSize(buffer)).toEqual({ width: 4, height: 6 });
    }
  });

  test('A custom size wider than the photo still downloads filled and correctly sized', async ({ page }) => {
    await uploadPng(page, LANDSCAPE_6X4_PNG);
    await chooseOption(page, 0, 'Custom');

    const numberInputs = page.locator('.n-input-number input');
    await numberInputs.nth(0).fill('2000');
    await numberInputs.nth(1).fill('500');

    const { buffer } = await download(page);
    expect(pngSize(buffer)).toEqual({ width: 2000, height: 500 });
  });

  test('Solid colors splits vertically for a landscape source and horizontally for a portrait one', async ({
    page,
  }) => {
    await uploadPng(page, LANDSCAPE_6X4_PNG);
    await chooseOption(page, 1, 'Solid colors');
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

    const verticalAxis = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) {
        return null;
      }
      const top = ctx.getImageData(1, 1, 1, 1).data;
      const bottom = ctx.getImageData(1, canvas.height - 2, 1, 1).data;
      return { topDiffersFromBottom: top[0] !== bottom[0] || top[1] !== bottom[1] || top[2] !== bottom[2] };
    });
    expect(verticalAxis?.topDiffersFromBottom).toBe(true);

    await page.getByRole('button', { name: /change photo/i }).click();
    await uploadPng(page, PORTRAIT_4X6_PNG);
    await chooseOption(page, 1, 'Solid colors');
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

    const horizontalAxis = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) {
        return null;
      }
      const left = ctx.getImageData(1, 1, 1, 1).data;
      const right = ctx.getImageData(canvas.width - 2, 1, 1, 1).data;
      return { leftDiffersFromRight: left[0] !== right[0] || left[1] !== right[1] || left[2] !== right[2] };
    });
    expect(horizontalAxis?.leftDiffersFromRight).toBe(true);
  });

  test('A non-image file shows an error and does not break the page', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles({
      name: 'photo.png',
      mimeType: 'image/png',
      buffer: Buffer.from('not actually a png'),
    });
    await expect(page.locator('.n-message')).toBeVisible();
    await expect(page.getByText('Drag and drop your photo here', { exact: false })).toBeVisible();
  });
});

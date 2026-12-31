import { beforeAll, describe, expect, it } from 'vitest';
import { type ColorTracerOptions, loadColorTracer, traceColors } from './color-tracer.service';

// vite.config.ts replaces the import of this module with an empty one, for the browser
const { readFileSync } = globalThis.process.getBuiltinModule('node:fs');

const options: ColorTracerOptions = {
  mode: 'spline',
  hierarchical: 'stacked',
  colorPrecision: 6,
  layerDifference: 16,
  filterSpeckle: 4,
  cornerThreshold: 60,
  lengthThreshold: 4,
  spliceThreshold: 45,
};

/** A blue image with a red square in the middle. */
function createImage(size = 40) {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inside = x >= 10 && x < 30 && y >= 10 && y < 30;
      data.set(inside ? [255, 0, 0, 255] : [0, 0, 255, 255], (y * size + x) * 4);
    }
  }
  return { data, width: size, height: size };
}

describe('color tracer', () => {
  beforeAll(async () => {
    const wasmPath = '../../../node_modules/@visioncortex/vtracer/pkg/vtracer_wasm_bg.wasm';
    await loadColorTracer(async () => readFileSync(new URL(wasmPath, import.meta.url)));
  });

  it('traces each color as a shape of a scalable image', () => {
    const svg = traceColors(createImage(), options);

    expect(svg).toContain('viewBox="0 0 40 40"');
    expect(svg).toMatch(/fill="#0000F[0-9A-F]"/i);
    expect(svg).toMatch(/fill="#F[0-9A-F]0000"/i);
    expect(svg.match(/<path/g)).toHaveLength(2);
  });

  it.each(['pixel', 'polygon', 'spline'] as const)('supports the %s mode in both layouts', (mode) => {
    for (const hierarchical of ['stacked', 'cutout'] as const) {
      expect(traceColors(createImage(), { ...options, mode, hierarchical })).toContain('<path');
    }
  });

  it('accepts the fractions a number field can give', () => {
    expect(traceColors(createImage(), { ...options, cornerThreshold: 60.5, filterSpeckle: 3.7 })).toContain('<path');
  });
});

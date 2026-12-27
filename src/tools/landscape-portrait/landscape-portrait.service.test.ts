import { describe, expect, it } from 'vitest';
import {
  blurPixels,
  getColorSplit,
  getGapAxis,
  getOrientedPresetSize,
  getPlacement,
  getStretchSegments,
  getSwappedSize,
  sanitizeSize,
} from './landscape-portrait.service';

const landscapePhoto = { width: 6000, height: 4000 };
const portraitPhoto = { width: 4000, height: 6000 };
const squarePhoto = { width: 5000, height: 5000 };
const portraitOutput = { width: 4000, height: 6000 };
const landscapeOutput = { width: 6000, height: 4000 };

describe('landscape-portrait', () => {
  it('swaps width and height literally, in either direction', () => {
    expect(getSwappedSize(landscapePhoto)).toEqual(portraitOutput);
    expect(getSwappedSize(portraitPhoto)).toEqual(landscapeOutput);
    expect(getSwappedSize(squarePhoto)).toEqual(squarePhoto);
  });

  it('orients a ratio preset to target the opposite of the source, defaulting portrait for a square source', () => {
    expect(getOrientedPresetSize({ photo: landscapePhoto, short: 1080, long: 1350 })).toEqual({
      width: 1080,
      height: 1350,
    });
    expect(getOrientedPresetSize({ photo: portraitPhoto, short: 1080, long: 1350 })).toEqual({
      width: 1350,
      height: 1080,
    });
    expect(getOrientedPresetSize({ photo: squarePhoto, short: 1080, long: 1350 })).toEqual({
      width: 1080,
      height: 1350,
    });
  });

  it('keeps custom sizes within limits', () => {
    expect(sanitizeSize({ width: null, height: 99999 })).toEqual({ width: 1, height: 12000 });
    expect(sanitizeSize({ width: 1080.4, height: -5 })).toEqual({ width: 1080, height: 1 });
  });

  it('fits the whole photo, or covers the output in crop mode, in either direction', () => {
    expect(getPlacement({ photo: landscapePhoto, output: portraitOutput, mode: 'blur', position: 0.5 })).toMatchObject({
      x: 0,
      y: 1667,
      width: 4000,
    });
    expect(getPlacement({ photo: portraitPhoto, output: landscapeOutput, mode: 'blur', position: 0.5 })).toMatchObject({
      x: 1667,
      y: 0,
      height: 4000,
    });
    expect(getPlacement({ photo: landscapePhoto, output: portraitOutput, mode: 'crop', position: 0.5 })).toEqual({
      x: -2500,
      y: 0,
      width: 9000,
      height: 6000,
    });
  });

  it('picks the gap axis with the larger gap', () => {
    expect(getGapAxis({ photo: landscapePhoto, output: portraitOutput, position: 0.5 })).toBe('vertical');
    expect(getGapAxis({ photo: portraitPhoto, output: landscapeOutput, position: 0.5 })).toBe('horizontal');
  });

  it('covers the whole output with stretched edges, without gaps, on the correct axis both ways', () => {
    expect(getStretchSegments({ photo: landscapePhoto, output: portraitOutput, depth: 0.0625, position: 0.5 })).toEqual(
      {
        isVertical: true,
        segments: [
          { source: [0, 250], target: [0, 1834] },
          { source: [250, 3750], target: [1834, 4167] },
          { source: [3750, 4000], target: [4167, 6000] },
        ],
      },
    );
    expect(
      getStretchSegments({ photo: portraitPhoto, output: landscapeOutput, depth: 0.0625, position: 0.5 }).isVertical,
    ).toBe(false);
    // Same shape: nothing to stretch at all
    expect(
      getStretchSegments({ photo: landscapePhoto, output: landscapePhoto, depth: 0.0625, position: 0.5 }).segments,
    ).toEqual([{ source: [0, 4000], target: [0, 4000] }]);
  });

  it('splits solid colors on the gap axis, not always top/bottom', () => {
    expect(getColorSplit({ photo: landscapePhoto, output: portraitOutput, position: 0.5 })).toEqual({
      axis: 'vertical',
      at: 3000,
    });
    expect(getColorSplit({ photo: portraitPhoto, output: landscapeOutput, position: 0.5 })).toEqual({
      axis: 'horizontal',
      at: 3000,
    });
  });

  it('blurs without changing flat colours or darkening transparent edges', () => {
    const flat = new Uint8ClampedArray(Array.from({ length: 25 }, () => [200, 100, 50, 255]).flat());
    blurPixels({ data: flat, width: 5, height: 5, radius: 2 });
    expect(Array.from(flat.slice(0, 4))).toEqual([200, 100, 50, 255]);

    const edge = new Uint8ClampedArray([200, 100, 50, 255, 0, 0, 0, 0]);
    blurPixels({ data: edge, width: 2, height: 1, radius: 1 });
    expect(edge[4]).toBe(200);
    expect(edge[7]).toBeGreaterThan(0);
  });
});

export type FillMode = 'blur' | 'color' | 'stretch' | 'crop';
export interface Size {
  width: number;
  height: number;
}
export interface Placement extends Size {
  x: number;
  y: number;
}
export interface Segment {
  source: [number, number];
  target: [number, number];
}

export const MAX_OUTPUT_SIDE = 12000;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** A literal width/height swap. Flips a landscape photo's size to portrait and vice versa; a no-op for a square size. */
export function getSwappedSize({ width, height }: Size): Size {
  return { width: height, height: width };
}

/**
 * A ratio preset's two side lengths (`short`, `long`), oriented to target the opposite of the source's
 * orientation. A square source has no opposite, so it defaults to the portrait pairing (`short` as width).
 */
export function getOrientedPresetSize({ photo, short, long }: { photo: Size; short: number; long: number }): Size {
  if (photo.width > photo.height) {
    return { width: short, height: long };
  }
  if (photo.height > photo.width) {
    return { width: long, height: short };
  }
  return { width: short, height: long };
}

export function sanitizeSize({ width, height }: { width: number | null; height: number | null }): Size {
  const sanitize = (side: number | null) => clamp(Math.round(side ?? 0) || 1, 1, MAX_OUTPUT_SIDE);
  return { width: sanitize(width), height: sanitize(height) };
}

/** Where the whole photo lands in the output. `position` goes from 0 (top or left) to 1 (bottom or right). */
export function getPlacement({
  photo,
  output,
  mode,
  position,
}: {
  photo: Size;
  output: Size;
  mode: FillMode;
  position: number;
}): Placement {
  const scales = [output.width / photo.width, output.height / photo.height];
  const scale = mode === 'crop' ? Math.max(...scales) : Math.min(...scales);
  const snap = (side: number, target: number) => (Math.abs(side - target) < 1 ? target : side);
  const width = snap(photo.width * scale, output.width);
  const height = snap(photo.height * scale, output.height);

  return {
    x: Math.round((output.width - width) * position),
    y: Math.round((output.height - height) * position),
    width,
    height,
  };
}

/** Which axis has the empty space once the photo is placed — the larger of the two gaps wins. */
export function getGapAxis({
  photo,
  output,
  position,
}: {
  photo: Size;
  output: Size;
  position: number;
}): 'vertical' | 'horizontal' {
  const placement = getPlacement({ photo, output, mode: 'stretch', position });
  const verticalGap = output.height - placement.height;
  const horizontalGap = output.width - placement.width;
  return verticalGap >= horizontalGap ? 'vertical' : 'horizontal';
}

/**
 * Slices the photo along the gap axis (see `getGapAxis`). Each edge strip, `depth` (0 to 0.25) of the
 * photo, is stretched outwards from its inner side, so it meets the untouched middle without a seam.
 */
export function getStretchSegments({
  photo,
  output,
  depth,
  position,
}: {
  photo: Size;
  output: Size;
  depth: number;
  position: number;
}) {
  const placement = getPlacement({ photo, output, mode: 'stretch', position });
  const isVertical = getGapAxis({ photo, output, position }) === 'vertical';
  const [photoLength, outputLength, start, length] = isVertical
    ? [photo.height, output.height, placement.y, placement.height]
    : [photo.width, output.width, placement.x, placement.width];

  const hasStart = start > 0;
  const hasEnd = start + length < outputLength - 0.5;
  const targetStart = hasStart ? Math.round(start + length * depth) : 0;
  const targetEnd = hasEnd ? Math.round(start + length * (1 - depth)) : outputLength;
  const sourceStart = hasStart ? photoLength * depth : 0;
  const sourceEnd = hasEnd ? photoLength * (1 - depth) : photoLength;

  const segments: Segment[] = [
    { source: [0, sourceStart], target: [0, targetStart] },
    { source: [sourceStart, sourceEnd], target: [targetStart, targetEnd] },
    { source: [sourceEnd, photoLength], target: [targetEnd, outputLength] },
  ];

  return { isVertical, segments: segments.filter(({ target: [from, to] }) => to > from) };
}

/**
 * Where the two "Solid colors" fill colors split, along the gap axis (see `getGapAxis`). The first color
 * is the top or left side, the second the bottom or right, matching whichever labels the UI shows.
 */
export function getColorSplit({ photo, output, position }: { photo: Size; output: Size; position: number }): {
  axis: 'vertical' | 'horizontal';
  at: number;
} {
  const placement = getPlacement({ photo, output, mode: 'color', position });
  const axis = getGapAxis({ photo, output, position });
  const at = axis === 'vertical' ? placement.y + placement.height / 2 : placement.x + placement.width / 2;
  return { axis, at: Math.round(at) };
}

/**
 * Three box blur passes, close to a Gaussian. Used in place of `ctx.filter`, which Safari has long lacked.
 * Colours are weighted by alpha so transparent pixels do not leave dark fringes.
 */
export function blurPixels({
  data,
  width,
  height,
  radius,
}: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  radius: number;
}) {
  let from = new Float32Array(data.length);
  let to = new Float32Array(data.length);

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3] / 255;
    from[i] = data[i] * alpha;
    from[i + 1] = data[i + 1] * alpha;
    from[i + 2] = data[i + 2] * alpha;
    from[i + 3] = data[i + 3];
  }

  const blurLines = ({
    length,
    lines,
    step,
    lineStep,
  }: {
    length: number;
    lines: number;
    step: number;
    lineStep: number;
  }) => {
    for (let line = 0; line < lines; line++) {
      for (let channel = 0; channel < 4; channel++) {
        const offset = line * lineStep + channel;
        const at = (index: number) => from[offset + clamp(index, 0, length - 1) * step];
        let sum = 0;
        for (let i = -radius; i <= radius; i++) {
          sum += at(i);
        }
        for (let i = 0; i < length; i++) {
          to[offset + i * step] = sum / (2 * radius + 1);
          sum += at(i + radius + 1) - at(i - radius);
        }
      }
    }
    [from, to] = [to, from];
  };

  for (let pass = 0; pass < 3; pass++) {
    blurLines({ length: width, lines: height, step: 4, lineStep: width * 4 });
    blurLines({ length: height, lines: width, step: width * 4, lineStep: 4 });
  }

  for (let i = 0; i < data.length; i += 4) {
    const alpha = from[i + 3] / 255 || 1;
    data[i] = from[i] / alpha;
    data[i + 1] = from[i + 1] / alpha;
    data[i + 2] = from[i + 2] / alpha;
    data[i + 3] = from[i + 3];
  }
}

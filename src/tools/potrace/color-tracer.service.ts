import { init, vectorize_rgba } from '@visioncortex/vtracer/pkg/vtracer_wasm.js';

/** The units are the ones shown to the user: degrees for angles, bits for the color precision. */
export interface ColorTracerOptions {
  mode: 'pixel' | 'polygon' | 'spline';
  hierarchical: 'stacked' | 'cutout';
  colorPrecision: number;
  layerDifference: number;
  filterSpeckle: number;
  cornerThreshold: number;
  lengthThreshold: number;
  spliceThreshold: number;
}

let ready: Promise<void> | undefined;

export function loadColorTracer(getWasm: () => Promise<BufferSource>): Promise<void> {
  ready ??= getWasm()
    .then((wasm) => init(wasm))
    .catch((error) => {
      // let the next image try again
      ready = undefined;
      throw error;
    });
  return ready;
}

export function traceColors(
  { data, width, height }: Pick<ImageData, 'data' | 'width' | 'height'>,
  options: ColorTracerOptions,
): string {
  const svg = vectorize_rgba(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), width, height, {
    ...options,
    // These are whole numbers for the tracer, which rejects anything else.
    colorPrecision: Math.round(options.colorPrecision),
    layerDifference: Math.round(options.layerDifference),
    filterSpeckle: Math.round(options.filterSpeckle),
    cornerThreshold: Math.round(options.cornerThreshold),
    spliceThreshold: Math.round(options.spliceThreshold),
    pathPrecision: 8,
  });

  // Without a viewBox the result is cropped instead of scaled when it is resized.
  return svg.includes('viewBox=') ? svg : svg.replace('<svg ', `<svg viewBox="0 0 ${width} ${height}" `);
}

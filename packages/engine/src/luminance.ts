/** sRGB 8-bit -> linear light, per WCAG relative luminance definition. */
const LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  LUT[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export const GRID = 8;
export const CELLS = GRID * GRID;

export function relLuminance(r: number, g: number, b: number): number {
  return 0.2126 * LUT[r] + 0.7152 * LUT[g] + 0.0722 * LUT[b];
}

/**
 * Average relative luminance of each cell of an 8x8 grid over an RGBA frame.
 * Averaging is done in linear light, so it is area-correct.
 */
export function cellLuminance(
  data: ArrayLike<number>,
  width: number,
  height: number,
  out: Float32Array = new Float32Array(CELLS),
): Float32Array {
  if (data.length < width * height * 4) throw new RangeError("frame buffer too small");
  const sums = new Float64Array(CELLS);
  const counts = new Uint32Array(CELLS);
  for (let y = 0; y < height; y++) {
    const row = ((y * GRID) / height) | 0;
    for (let x = 0; x < width; x++) {
      const cell = row * GRID + (((x * GRID) / width) | 0);
      const i = (y * width + x) * 4;
      sums[cell] += relLuminance(data[i] | 0, data[i + 1] | 0, data[i + 2] | 0);
      counts[cell]++;
    }
  }
  for (let c = 0; c < CELLS; c++) out[c] = counts[c] ? sums[c] / counts[c] : 0;
  return out;
}

/**
 * Per-cell "redness" for the red-flash test: mean over the cell of (R-G-B)/255
 * for pixels where R/(R+G+B) >= 0.8 (saturated red), else 0. Approximates the
 * WCAG red-flash definition; not exact.
 */
export function cellRedness(
  data: ArrayLike<number>,
  width: number,
  height: number,
  out: Float32Array = new Float32Array(CELLS),
): Float32Array {
  if (data.length < width * height * 4) throw new RangeError("frame buffer too small");
  const sums = new Float64Array(CELLS);
  const counts = new Uint32Array(CELLS);
  for (let y = 0; y < height; y++) {
    const row = ((y * GRID) / height) | 0;
    for (let x = 0; x < width; x++) {
      const cell = row * GRID + (((x * GRID) / width) | 0);
      const i = (y * width + x) * 4;
      const r = data[i] | 0, g = data[i + 1] | 0, b = data[i + 2] | 0;
      const sum = r + g + b;
      if (sum > 0 && r / sum >= 0.8) sums[cell] += Math.max(0, r - g - b) / 255;
      counts[cell]++;
    }
  }
  for (let c = 0; c < CELLS; c++) out[c] = counts[c] ? sums[c] / counts[c] : 0;
  return out;
}

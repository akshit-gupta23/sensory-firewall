export const W = 64;
export const H = 36;

export interface Vector {
  name: string;
  note: string;
  fps: number;
  /** Should the conservative default detector flag this sequence? */
  expectFlag: boolean;
  /** Should the red-flash channel specifically fire? (default false) */
  expectRed?: boolean;
  frames: Uint8ClampedArray[];
}

/** Small deterministic PRNG so vectors are reproducible. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function frame(fn: (x: number, y: number) => number): Uint8ClampedArray {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = fn(x, y), i = (y * W + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
  return d;
}

function frameRGB(fn: (x: number, y: number) => [number, number, number]): Uint8ClampedArray {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [r, g, b] = fn(x, y), i = (y * W + x) * 4;
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
    }
  return d;
}

/** Full-frame colour alternation between two RGB states, `hz` cycles per second. */
function colorStrobe(name: string, note: string, expectFlag: boolean, expectRed: boolean, a: [number, number, number], b: [number, number, number], hz: number): Vector {
  const fps = 60;
  const frames = Array.from({ length: 180 }, (_, i) => {
    const c = Math.floor((i / fps) * hz * 2) % 2 === 1 ? b : a;
    return frameRGB(() => c);
  });
  return { name, note, fps, expectFlag, expectRed, frames };
}

interface StrobeOpts {
  hz: number; lo?: number; hi?: number; area?: number; seconds?: number; fps?: number;
  noise?: number; from?: number; to?: number;
}

/** Square-wave strobe: `hz` full cycles (flashes) per second over `area` of the frame. */
function strobe(name: string, note: string, expectFlag: boolean, o: StrobeOpts): Vector {
  const fps = o.fps ?? 60, lo = o.lo ?? 0, hi = o.hi ?? 255, area = o.area ?? 1;
  const n = Math.round((o.seconds ?? 3) * fps), rand = rng(7), noise = o.noise ?? 0;
  const frames: Uint8ClampedArray[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / fps;
    const on = o.from !== undefined && (t < o.from || t >= (o.to ?? Infinity)) ? false : Math.floor(t * o.hz * 2) % 2 === 1;
    const burst = o.from === undefined || (t >= o.from && t < (o.to ?? Infinity));
    frames.push(frame((x) => {
      const inside = x < W * area;
      const base = inside ? (burst && on ? hi : lo) : 20;
      return base + (noise ? (rand() - 0.5) * 2 * noise : 0);
    }));
  }
  return { name, note, fps, expectFlag, frames };
}

export function buildVectors(): Vector[] {
  const rand = rng(11);
  const steady: Vector = {
    name: "steady-gray", note: "constant mid gray", fps: 60, expectFlag: false,
    frames: Array.from({ length: 180 }, () => frame(() => 128)),
  };
  const noisy: Vector = {
    name: "video-like-noise", note: "per-pixel random noise around mid gray", fps: 30, expectFlag: false,
    frames: Array.from({ length: 90 }, () => frame(() => 110 + rand() * 40)),
  };
  const fade: Vector = {
    name: "slow-fade-0.5hz", note: "full-frame sine fade, 0.5 Hz", fps: 60, expectFlag: false,
    frames: Array.from({ length: 240 }, (_, i) => frame(() => 127.5 + 127.5 * Math.sin(2 * Math.PI * 0.5 * (i / 60)))),
  };
  const single: Vector = {
    name: "single-flash", note: "one 100 ms flash in 3 s", fps: 60, expectFlag: false,
    frames: Array.from({ length: 180 }, (_, i) => frame(() => (i >= 60 && i < 66 ? 255 : 0))),
  };
  return [
    steady, noisy, fade, single,
    strobe("strobe-1hz", "1 flash/s full frame", false, { hz: 1 }),
    strobe("strobe-2hz", "2 flashes/s full frame (below default threshold)", false, { hz: 2 }),
    strobe("strobe-3hz", "3 flashes/s full frame (flagged: conservative)", true, { hz: 3 }),
    strobe("strobe-5hz", "5 flashes/s full frame", true, { hz: 5 }),
    strobe("strobe-10hz", "10 flashes/s full frame", true, { hz: 10 }),
    strobe("strobe-4hz-30fps", "4 flashes/s sampled at 30 fps", true, { hz: 4, fps: 30 }),
    strobe("strobe-4hz-half-area", "4 flashes/s over half the frame", true, { hz: 4, area: 0.5 }),
    strobe("strobe-5hz-noisy", "5 flashes/s with +-12 pixel noise", true, { hz: 5, noise: 12 }),
    strobe("strobe-5hz-burst", "calm, then a 5 Hz burst from 1.0 s to 2.0 s", true, { hz: 5, from: 1, to: 2, seconds: 4 }),
    strobe("strobe-5hz-small-area", "5 flashes/s over 10% of frame (known miss: below area threshold)", false, { hz: 5, area: 0.1 }),
    strobe("strobe-5hz-bright", "5 flashes/s, both states above 0.8 luminance (WCAG exempt)", false, { hz: 5, lo: 240, hi: 255 }),
    strobe("strobe-5hz-low-contrast", "5 flashes/s, luminance change under 0.10", false, { hz: 5, lo: 120, hi: 135 }),
    colorStrobe("red-black-4hz", "saturated red to black, 4 flashes/s", true, true, [255, 0, 0], [0, 0, 0], 4),
    colorStrobe("red-green-equiluminant-4hz", "red to green of equal luminance, 4 flashes/s (red channel only)", true, true, [255, 0, 0], [0, 149, 0], 4),
    colorStrobe("pink-shift-4hz", "unsaturated pink shift, luminance change under 0.10, 4 flashes/s", false, false, [255, 150, 150], [255, 170, 170], 4),
    colorStrobe("red-black-1hz", "saturated red to black, 1 flash/s", false, false, [255, 0, 0], [0, 0, 0], 1),
  ];
}

/** Audio test signals: mono Float32 hops of 50 ms at 16 kHz. */
export const AUDIO_RATE = 16000;
export const HOP = AUDIO_RATE * 0.05;

export function toneHops(levels: number[]): Float32Array[] {
  // level = peak amplitude (0..1) of a 440 Hz tone per hop; 0 = silence
  let phase = 0;
  return levels.map((a) => {
    const h = new Float32Array(HOP);
    for (let i = 0; i < HOP; i++) { h[i] = a * Math.sin(phase); phase += (2 * Math.PI * 440) / AUDIO_RATE; }
    return h;
  });
}

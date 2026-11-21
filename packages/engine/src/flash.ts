import { CELLS } from "./luminance";

export interface FlashConfig {
  /** Minimum relative-luminance change that counts as a transition (WCAG: 0.10). */
  deltaThreshold: number;
  /** A transition only counts if the darker state is below this (WCAG: 0.80). */
  darkLimit: number;
  /** Fraction of the frame that must transition together (approximates the 25% rule). */
  areaThreshold: number;
  /** Flag at or above this many flashes (= pairs of opposing transitions) per second. */
  flashesPerSecond: number;
  /** Sliding window for counting transitions. */
  windowMs: number;
  /** Hysteresis: engage on 2 opposing transitions within this time. */
  engageWindowMs: number;
  /** Hysteresis: release after this long without a transition. */
  releaseMs: number;
}

export const DEFAULT_FLASH_CONFIG: FlashConfig = {
  deltaThreshold: 0.1,
  darkLimit: 0.8,
  areaThreshold: 0.25,
  flashesPerSecond: 3,
  windowMs: 1000,
  engageWindowMs: 300,
  releaseMs: 1500,
};

export interface FlashResult {
  t: number;
  /** Alternating transitions inside the window. */
  transitions: number;
  flashesPerSec: number;
  /** Largest fraction of cells that transitioned together on this frame (0..1). */
  area: number;
  /** Conservative flash-rate flag. */
  flagged: boolean;
  /** Hysteresis state: true while the guard should stay engaged. */
  engaged: boolean;
}

interface Ev {
  t: number;
  s: 1 | -1;
}

/**
 * Simplified WCAG 2.3.1 general-flash detector. Feed it per-cell luminance
 * frames (see cellLuminance) with monotonic timestamps in ms.
 * Not a compliance tool: no red-flash test, 8x8 grid instead of a 10-degree field.
 */
export class FlashDetector {
  readonly cfg: FlashConfig;
  private ref = new Float32Array(CELLS);
  private dir = new Int8Array(CELLS);
  private events: Ev[] = [];
  private lastSign: 0 | 1 | -1 = 0;
  private engaged = false;
  private primed = false;

  constructor(cfg: Partial<FlashConfig> = {}) {
    this.cfg = { ...DEFAULT_FLASH_CONFIG, ...cfg };
  }

  reset(): void {
    this.dir.fill(0);
    this.events = [];
    this.lastSign = 0;
    this.engaged = false;
    this.primed = false;
  }

  push(cells: Float32Array, t: number): FlashResult {
    const { deltaThreshold, darkLimit, areaThreshold, windowMs, engageWindowMs, releaseMs } = this.cfg;
    if (!this.primed) {
      this.ref.set(cells);
      this.primed = true;
      return { t, transitions: 0, flashesPerSec: 0, area: 0, flagged: false, engaged: false };
    }
    let up = 0;
    let down = 0;
    for (let i = 0; i < CELLS; i++) {
      const cur = cells[i];
      const ref = this.ref[i];
      const dir = this.dir[i];
      if (dir === 1 && cur > ref) { this.ref[i] = cur; continue; } // rise continues
      if (dir === -1 && cur < ref) { this.ref[i] = cur; continue; } // fall continues
      const d = cur - ref;
      if (d >= deltaThreshold && ref < darkLimit) {
        up++; this.dir[i] = 1; this.ref[i] = cur;
      } else if (-d >= deltaThreshold && cur < darkLimit) {
        down++; this.dir[i] = -1; this.ref[i] = cur;
      }
    }
    const area = Math.max(up, down) / CELLS;
    if (area >= areaThreshold) {
      const s: 1 | -1 = up >= down ? 1 : -1;
      if (s !== this.lastSign) {
        this.events.push({ t, s });
        this.lastSign = s;
      }
    }
    const keep = Math.max(windowMs, releaseMs);
    while (this.events.length && this.events[0].t <= t - keep) this.events.shift();

    let transitions = 0;
    let recent = 0;
    for (const e of this.events) {
      if (e.t > t - windowMs) transitions++;
      if (e.t > t - engageWindowMs) recent++;
    }
    const flashesPerSec = transitions / 2;
    const flagged = flashesPerSec >= this.cfg.flashesPerSecond;
    const lastT = this.events.length ? this.events[this.events.length - 1].t : -Infinity;
    if (flagged || recent >= 2) this.engaged = true;
    else if (this.engaged && t - lastT >= releaseMs) this.engaged = false;
    return { t, transitions, flashesPerSec, area, flagged, engaged: this.engaged };
  }
}

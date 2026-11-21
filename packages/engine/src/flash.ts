import { CELLS } from "./luminance";

export interface FlashConfig {
  /** Minimum relative-luminance change that counts as a transition (WCAG: 0.10). */
  deltaThreshold: number;
  /** A transition only counts if the darker state is below this (WCAG: 0.80). */
  darkLimit: number;
  /** Fraction of the frame that must transition together (approximates the 25% rule). */
  areaThreshold: number;
  /** Red channel: minimum change in the redness measure (see cellRedness) that counts as a transition. */
  redDeltaThreshold: number;
  /** Flag at or above this many flashes (= pairs of opposing transitions) per second. */
  flashesPerSecond: number;
  /** Sliding window for counting transitions. */
  windowMs: number;
  /** Hysteresis: engage on 2 opposing transitions within this time. */
  engageWindowMs: number;
  /** Early guard: engage on the first qualifying transition and hold this long unless confirmed (0 disables). */
  suspectMs: number;
  /** Hysteresis: release after this long without a transition. */
  releaseMs: number;
}

export const DEFAULT_FLASH_CONFIG: FlashConfig = {
  deltaThreshold: 0.1,
  darkLimit: 0.8,
  redDeltaThreshold: 0.2,
  areaThreshold: 0.25,
  flashesPerSecond: 3,
  windowMs: 1000,
  engageWindowMs: 300,
  suspectMs: 400,
  releaseMs: 1500,
};

export interface FlashResult {
  t: number;
  /** Alternating transitions inside the window. */
  transitions: number;
  flashesPerSec: number;
  /** Largest fraction of cells that transitioned together on this frame (0..1). */
  area: number;
  /** Red-flash rate (saturated red transitions) per second. */
  redFlashesPerSec: number;
  /** Conservative flash-rate flag (general or red). */
  flagged: boolean;
  /** Hysteresis state: true while the guard should stay engaged. */
  engaged: boolean;
}

interface Ev {
  t: number;
  s: 1 | -1;
}

/** Tracks opposing transitions of one per-cell signal (luminance or redness). */
class Channel {
  private ref = new Float32Array(CELLS);
  private dir = new Int8Array(CELLS);
  private events: Ev[] = [];
  private lastSign: 0 | 1 | -1 = 0;
  private primed = false;

  constructor(private delta: number, private limit: number, private area: number) {}

  reset(): void {
    this.dir.fill(0);
    this.events = [];
    this.lastSign = 0;
    this.primed = false;
  }

  step(cells: Float32Array, t: number, keep: number, window: number, engageWindow: number) {
    if (!this.primed) {
      this.ref.set(cells);
      this.primed = true;
      return { transitions: 0, recent: 0, lastT: -Infinity, area: 0 };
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
      if (d >= this.delta && ref < this.limit) {
        up++; this.dir[i] = 1; this.ref[i] = cur;
      } else if (-d >= this.delta && cur < this.limit) {
        down++; this.dir[i] = -1; this.ref[i] = cur;
      }
    }
    const area = Math.max(up, down) / CELLS;
    if (area >= this.area) {
      const s: 1 | -1 = up >= down ? 1 : -1;
      if (s !== this.lastSign) {
        this.events.push({ t, s });
        this.lastSign = s;
      }
    }
    while (this.events.length && this.events[0].t <= t - keep) this.events.shift();
    let transitions = 0;
    let recent = 0;
    for (const e of this.events) {
      if (e.t > t - window) transitions++;
      if (e.t > t - engageWindow) recent++;
    }
    const lastT = this.events.length ? this.events[this.events.length - 1].t : -Infinity;
    return { transitions, recent, lastT, area };
  }
}

/**
 * Simplified WCAG 2.3.1 flash detector: general flash (luminance) plus red flash
 * (saturated-red transitions). Feed it per-cell frames (see cellLuminance and
 * cellRedness) with monotonic timestamps in ms.
 * Not a compliance tool: 8x8 grid instead of a 10-degree field, approximated red test.
 */
export class FlashDetector {
  readonly cfg: FlashConfig;
  private lum: Channel;
  private red: Channel;
  private confirmed = false;

  constructor(cfg: Partial<FlashConfig> = {}) {
    this.cfg = { ...DEFAULT_FLASH_CONFIG, ...cfg };
    this.lum = new Channel(this.cfg.deltaThreshold, this.cfg.darkLimit, this.cfg.areaThreshold);
    this.red = new Channel(this.cfg.redDeltaThreshold, Infinity, this.cfg.areaThreshold);
  }

  reset(): void {
    this.lum.reset();
    this.red.reset();
    this.confirmed = false;
  }

  /** `redness` is optional; without it only the general-flash test runs. */
  push(cells: Float32Array, t: number, redness?: Float32Array): FlashResult {
    const { windowMs, engageWindowMs, releaseMs } = this.cfg;
    const keep = Math.max(windowMs, releaseMs);
    const l = this.lum.step(cells, t, keep, windowMs, engageWindowMs);
    const r = redness ? this.red.step(redness, t, keep, windowMs, engageWindowMs) : { transitions: 0, recent: 0, lastT: -Infinity, area: 0 };
    const flashesPerSec = l.transitions / 2;
    const redFlashesPerSec = r.transitions / 2;
    const flagged = flashesPerSec >= this.cfg.flashesPerSecond || redFlashesPerSec >= this.cfg.flashesPerSecond;
    const lastT = Math.max(l.lastT, r.lastT);
    if (flagged || l.recent >= 2 || r.recent >= 2) this.confirmed = true;
    else if (this.confirmed && t - lastT >= releaseMs) this.confirmed = false;
    // Early guard: one big transition is enough to start dimming; it lapses quickly if nothing follows.
    const suspect = this.cfg.suspectMs > 0 && t - lastT < this.cfg.suspectMs;
    return { t, transitions: l.transitions, flashesPerSec, redFlashesPerSec, area: Math.max(l.area, r.area), flagged, engaged: this.confirmed || suspect };
  }
}

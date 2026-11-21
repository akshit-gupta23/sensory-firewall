import { describe, expect, it } from "vitest";
import { AudioMonitor, FlashDetector, cellLuminance, cellRedness, relLuminance, rmsDbfs, scoreStatic, scoreLive, PROFILES } from "../src";
import { buildVectors, toneHops, W, H } from "../../vectors/src";

function run(v: ReturnType<typeof buildVectors>[number]) {
  const det = new FlashDetector();
  let flagged = false, engaged = false, red = 0;
  v.frames.forEach((f, i) => {
    const r = det.push(cellLuminance(f, W, H), (i * 1000) / v.fps, cellRedness(f, W, H));
    flagged ||= r.flagged;
    engaged ||= r.engaged;
    red = Math.max(red, r.redFlashesPerSec);
  });
  return { flagged, engaged, red };
}

describe("luminance", () => {
  it("matches WCAG endpoints", () => {
    expect(relLuminance(0, 0, 0)).toBe(0);
    expect(relLuminance(255, 255, 255)).toBeCloseTo(1, 5);
    expect(relLuminance(255, 0, 0)).toBeCloseTo(0.2126, 4);
  });
  it("rejects short buffers", () => {
    expect(() => cellLuminance(new Uint8ClampedArray(4), 64, 36)).toThrow();
  });
});

describe("flash detector vectors", () => {
  for (const v of buildVectors()) {
    it(`${v.name}: ${v.expectFlag ? "flags" : "does not flag"}`, () => {
      expect(run(v).flagged).toBe(v.expectFlag);
    });
  }
  for (const v of buildVectors().filter((x) => x.expectRed !== undefined)) {
    it(`${v.name}: red channel ${v.expectRed ? "fires" : "stays quiet"}`, () => {
      expect(run(v).red >= 3).toBe(v.expectRed);
    });
  }
  it("grayscale vectors never trigger the red channel", () => {
    for (const v of buildVectors().filter((x) => x.expectRed === undefined)) expect(run(v).red).toBe(0);
  });
  it("engages on a burst and releases after calm", () => {
    const v = buildVectors().find((x) => x.name === "strobe-5hz-burst")!;
    const det = new FlashDetector();
    const states = v.frames.map((f, i) => det.push(cellLuminance(f, W, H), (i * 1000) / v.fps).engaged);
    expect(states[30]).toBe(false); // calm before burst at 1.0 s
    expect(states.slice(60, 120).some(Boolean)).toBe(true);
    expect(states[states.length - 1]).toBe(false); // released by 4.0 s (calm since 2.0 s, 1.5 s release)
  });
});

describe("early guard", () => {
  it("engages on the first transition, before the flag, and lapses if nothing follows", () => {
    const v = buildVectors().find((x) => x.name === "strobe-5hz")!;
    const det = new FlashDetector();
    let firstEngaged = -1, firstFlag = -1;
    v.frames.forEach((f, i) => {
      const r = det.push(cellLuminance(f, W, H), (i * 1000) / v.fps);
      if (r.engaged && firstEngaged < 0) firstEngaged = i;
      if (r.flagged && firstFlag < 0) firstFlag = i;
    });
    expect(firstEngaged).toBeGreaterThanOrEqual(0);
    expect(firstEngaged).toBeLessThan(firstFlag);
    const one = new FlashDetector();
    const dark = cellLuminance(new Uint8ClampedArray(W * H * 4).fill(0), W, H);
    const bright = new Float32Array(64).fill(0.5);
    one.push(dark, 0);
    expect(one.push(bright, 33).engaged).toBe(true);
    expect(one.push(bright, 33 + 500).engaged).toBe(false);
  });
});

describe("audio", () => {
  it("rms of full-scale tone is about -3 dBFS", () => {
    expect(rmsDbfs(toneHops([1])[0])).toBeCloseTo(-3, 0);
    expect(rmsDbfs(new Float32Array(100))).toBe(-100);
  });
  it("detects a sudden loud onset but not a gentle ramp", () => {
    const sudden = new AudioMonitor();
    const a = toneHops([0, 0, 0, 0.8, 0.8]).map((h, i) => sudden.push(h, i * 50).onset);
    expect(a.some(Boolean)).toBe(true);
    const ramp = new AudioMonitor();
    const b = toneHops([0.05, 0.07, 0.1, 0.14, 0.2, 0.28, 0.4]).map((h, i) => ramp.push(h, i * 50).onset);
    expect(b.some(Boolean)).toBe(false);
  });
});

describe("score and profiles", () => {
  it("calm page scores 100, busy page is intense", () => {
    expect(scoreStatic({ autoplayVideos: 0, autoplayAudio: 0, infiniteAnimations: 0, animatedGifs: 0, scrollEffects: 0, blinkOrMarquee: 0 }).score).toBe(100);
    const busy = scoreStatic({ autoplayVideos: 3, autoplayAudio: 2, infiniteAnimations: 8, animatedGifs: 5, scrollEffects: 4, blinkOrMarquee: 2 });
    expect(busy.band).toBe("intense");
    expect(busy.factors.length).toBeGreaterThan(3);
  });
  it("live score drops with flags", () => {
    const calm = scoreLive({ minutes: 5, flagEvents: 0, engagedSeconds: 0, audioOnsets: 0 });
    const rough = scoreLive({ minutes: 1, flagEvents: 4, engagedSeconds: 20, audioOnsets: 3 });
    expect(calm.score).toBe(100);
    expect(rough.score).toBeLessThan(calm.score);
  });
  it("strict profile is more sensitive than default", () => {
    expect(PROFILES["photosensitive-strict"].flash.flashesPerSecond!).toBeLessThan(3);
  });
});

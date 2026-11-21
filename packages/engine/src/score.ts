export type Band = "calm" | "moderate" | "intense";

export interface ScoreFactor {
  id: string;
  label: string;
  penalty: number;
  detail: string;
}

export interface SensoryScore {
  /** 100 = calm, 0 = very intense. */
  score: number;
  band: Band;
  factors: ScoreFactor[];
}

export interface StaticSignals {
  autoplayVideos: number;
  autoplayAudio: number;
  infiniteAnimations: number;
  animatedGifs: number;
  scrollEffects: number;
  blinkOrMarquee: number;
}

export interface LiveSignals {
  minutes: number;
  flagEvents: number;
  engagedSeconds: number;
  audioOnsets: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function finish(factors: ScoreFactor[]): SensoryScore {
  const active = factors.filter((f) => f.penalty > 0);
  const score = Math.round(clamp(100 - active.reduce((a, f) => a + f.penalty, 0), 0, 100));
  return { score, band: score >= 75 ? "calm" : score >= 45 ? "moderate" : "intense", factors: active };
}

function factor(id: string, label: string, count: number, per: number, cap: number, unit: string): ScoreFactor {
  return { id, label, penalty: clamp(count * per, 0, cap), detail: `${count} ${unit}` };
}

export function scoreStatic(s: StaticSignals): SensoryScore {
  return finish([
    factor("autoplay-video", "Autoplaying video", s.autoplayVideos, 12, 30, "autoplaying videos"),
    factor("autoplay-audio", "Autoplaying audio", s.autoplayAudio, 15, 30, "autoplaying audio elements"),
    factor("infinite-anim", "Endless animation", s.infiniteAnimations, 4, 25, "infinite animations"),
    factor("gif", "Animated images", s.animatedGifs, 5, 15, "animated images"),
    factor("scroll", "Scroll-driven effects", s.scrollEffects, 5, 15, "scroll effects"),
    factor("blink", "Blinking or marquee text", s.blinkOrMarquee, 10, 20, "blinking/marquee items"),
  ]);
}

export function scoreLive(l: LiveSignals): SensoryScore {
  const m = Math.max(l.minutes, 1 / 60);
  return finish([
    factor("flash", "Flash-rate flags", Math.round((l.flagEvents / m) * 10) / 10, 15, 50, "flags per minute"),
    factor("engaged", "Time the guard was engaged", Math.round((l.engagedSeconds / (m * 60)) * 100), 0.4, 25, "% of time"),
    factor("onsets", "Sudden loud sounds", Math.round((l.audioOnsets / m) * 10) / 10, 5, 25, "sudden onsets per minute"),
  ]);
}

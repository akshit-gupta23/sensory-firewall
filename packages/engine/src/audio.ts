export const SILENCE_DB = -100;

/** RMS level in dBFS (0 = full scale). */
export function rmsDbfs(samples: ArrayLike<number>): number {
  if (!samples.length) return SILENCE_DB;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / samples.length);
  return rms < 1e-5 ? SILENCE_DB : 20 * Math.log10(rms);
}

export interface AudioConfig {
  /** Rise (dB) within onsetWindowMs that counts as a sudden onset. */
  onsetDb: number;
  onsetWindowMs: number;
  /** Ignore onsets whose level stays below this (rise from silence to near-silence). */
  onsetFloorDb: number;
}

export const DEFAULT_AUDIO_CONFIG: AudioConfig = { onsetDb: 12, onsetWindowMs: 100, onsetFloorDb: -40 };

export interface AudioResult {
  t: number;
  dbfs: number;
  onset: boolean;
}

/** Feed one ~50 ms hop of mono samples at a time. */
export class AudioMonitor {
  readonly cfg: AudioConfig;
  private hist: { t: number; db: number }[] = [];
  constructor(cfg: Partial<AudioConfig> = {}) {
    this.cfg = { ...DEFAULT_AUDIO_CONFIG, ...cfg };
  }
  push(samples: ArrayLike<number>, t: number): AudioResult {
    const db = rmsDbfs(samples);
    const from = t - this.cfg.onsetWindowMs;
    this.hist = this.hist.filter((h) => h.t >= from);
    const min = this.hist.length ? Math.min(...this.hist.map((h) => h.db)) : db;
    const onset = db >= this.cfg.onsetFloorDb && db - min >= this.cfg.onsetDb;
    this.hist.push({ t, db });
    return { t, dbfs: db, onset };
  }
}

import type { FlashConfig } from "./flash";

export type ProfileId = "photosensitive-strict" | "migraine" | "vestibular" | "sensory-processing" | "custom";

export interface Profile {
  id: ProfileId;
  label: string;
  flash: Partial<FlashConfig>;
  /** Temporal smoothing strength 0..1 applied while the guard is engaged. */
  smoothing: number;
  audio: { thresholdDb: number; ratio: number; onsetDb: number; duckDb: number };
  /** Freeze animations / parallax automatically. */
  calmMotion: boolean;
}

export const PROFILES: Record<ProfileId, Profile> = {
  "photosensitive-strict": {
    id: "photosensitive-strict",
    label: "Photosensitive (strict)",
    flash: { flashesPerSecond: 2, areaThreshold: 0.15, deltaThreshold: 0.08, redDeltaThreshold: 0.15 },
    smoothing: 0.7,
    audio: { thresholdDb: -24, ratio: 8, onsetDb: 9, duckDb: -12 },
    calmMotion: false,
  },
  migraine: {
    id: "migraine",
    label: "Migraine",
    flash: { flashesPerSecond: 2.5, areaThreshold: 0.2, redDeltaThreshold: 0.18 },
    smoothing: 0.55,
    audio: { thresholdDb: -26, ratio: 6, onsetDb: 10, duckDb: -10 },
    calmMotion: false,
  },
  vestibular: {
    id: "vestibular",
    label: "Vestibular / motion",
    flash: {},
    smoothing: 0.4,
    audio: { thresholdDb: -20, ratio: 4, onsetDb: 12, duckDb: -8 },
    calmMotion: true,
  },
  "sensory-processing": {
    id: "sensory-processing",
    label: "Sensory processing",
    flash: { flashesPerSecond: 2.5 },
    smoothing: 0.5,
    audio: { thresholdDb: -30, ratio: 10, onsetDb: 8, duckDb: -18 },
    calmMotion: true,
  },
  custom: {
    id: "custom",
    label: "Custom",
    flash: {},
    smoothing: 0.5,
    audio: { thresholdDb: -24, ratio: 6, onsetDb: 12, duckDb: -10 },
    calmMotion: false,
  },
};

import {
  AudioMonitor, FlashDetector, PROFILES, cellLuminance, cellRedness, cellRedness, scoreLive, scoreStatic,
  type ProfileId,
} from "@sf/engine";

const W = 64, H = 36;
interface Settings { profile: ProfileId; enabled: boolean; calm: boolean }
let settings: Settings = { profile: "photosensitive-strict", enabled: true, calm: false };

const t0 = performance.now();
const live = { flagEvents: 0, engagedMs: 0, audioOnsets: 0 };
const tracked = new WeakSet<HTMLVideoElement>();
const videos = new Set<HTMLVideoElement>();
let unanalysed = 0;
let engagedNow = 0;
const mutedByUs = new Set<HTMLMediaElement>();
const pausedByUs = new Set<HTMLMediaElement>();

const profile = () => PROFILES[settings.profile];

function sameOriginish(v: HTMLVideoElement): boolean {
  const src = v.currentSrc || v.src;
  if (!src || src.startsWith("blob:")) return true; // MSE streams are usually same-origin
  try { return new URL(src, location.href).origin === location.origin || v.crossOrigin !== null; }
  catch { return false; }
}

function trackVideo(v: HTMLVideoElement) {
  if (tracked.has(v)) return;
  tracked.add(v);
  videos.add(v);
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const cells = new Float32Array(64);
  const red = new Float32Array(64);
  let det = new FlashDetector(profile().flash);
  const origFilter = v.style.filter;
  const release = () => { v.style.filter = origFilter; if (wasEngaged) { engagedNow--; wasEngaged = false; } det.reset(); };
  let lastProfile = settings.profile, lastT = 0, wasEngaged = false, wasFlagged = false, tainted = false;

  const step = (_now: number, meta: VideoFrameCallbackMetadata) => {
    if (!v.isConnected) { videos.delete(v); if (wasEngaged) engagedNow--; return; }
    if (!settings.enabled) { if (wasEngaged || v.style.filter !== origFilter) release(); v.requestVideoFrameCallback(step); return; }
    if (lastProfile !== settings.profile) { det = new FlashDetector(profile().flash); lastProfile = settings.profile; }
    if (!tainted && v.videoWidth) {
      try {
        ctx.drawImage(v, 0, 0, W, H);
        const px = ctx.getImageData(0, 0, W, H).data;
        const r = det.push(cellLuminance(px, W, H, cells), meta.mediaTime * 1000, cellRedness(px, W, H, red));
        if (r.flagged && !wasFlagged) live.flagEvents++;
        wasFlagged = r.flagged;
        if (r.engaged !== wasEngaged) { engagedNow += r.engaged ? 1 : -1; wasEngaged = r.engaged; }
        if (r.engaged) live.engagedMs += Math.max(0, Math.min(meta.mediaTime * 1000 - lastT, 1000));
        lastT = meta.mediaTime * 1000;
        // Dim and flatten contrast while engaged; strength comes from the profile.
        const s = profile().smoothing;
        v.style.filter = r.engaged ? `brightness(${1 - 0.5 * s}) contrast(${1 - 0.5 * s})` : origFilter;
      } catch {
        tainted = true; // cross-origin without CORS: pixels unreadable
        release();
        unanalysed++;
      }
    }
    v.requestVideoFrameCallback(step);
  };
  v.addEventListener("seeked", () => { det.reset(); lastT = 0; });
  v.requestVideoFrameCallback(step);
  attachAudio(v);
}

// Audio: compressor + ducker on same-origin media only (cross-origin sources would go silent).
function attachAudio(v: HTMLVideoElement) {
  if (!sameOriginish(v)) return;
  let ac: AudioContext;
  try { ac = new AudioContext(); } catch { return; }
  let src: MediaElementAudioSourceNode;
  try { src = ac.createMediaElementSource(v); } catch { void ac.close(); return; }
  const comp = ac.createDynamicsCompressor();
  const duck = ac.createGain();
  const an = ac.createAnalyser();
  an.fftSize = 2048;
  src.connect(comp).connect(duck).connect(ac.destination);
  comp.connect(an); // measure before the ducker so recovery is not read as a new onset
  const resume0 = () => { if (ac.state === "suspended") void ac.resume(); };
  if (!v.paused) resume0();
  const mon = new AudioMonitor(profile().audio);
  const buf = new Float32Array(an.fftSize);
  const resume = () => { if (ac.state === "suspended") void ac.resume(); };
  v.addEventListener("play", resume);
  const timer = setInterval(() => {
    if (!v.isConnected) { clearInterval(timer); videos.delete(v); void ac.close(); return; }
    const a = profile().audio;
    comp.threshold.value = settings.enabled ? a.thresholdDb : 0;
    comp.ratio.value = settings.enabled ? a.ratio : 1;
    an.getFloatTimeDomainData(buf);
    const r = mon.push(buf.subarray(buf.length - 800), performance.now());
    if (r.onset && settings.enabled) {
      live.audioOnsets++;
      duck.gain.setTargetAtTime(Math.pow(10, a.duckDb / 20), ac.currentTime, 0.01);
      duck.gain.setTargetAtTime(1, ac.currentTime + 0.4, 0.3);
    }
  }, 50);
}

// Calm mode: static and silent, fully undoable.
const calmStyle = document.createElement("style");
calmStyle.textContent = "*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}";
function applyCalm() {
  if (settings.calm) {
    if (!calmStyle.isConnected) document.documentElement.appendChild(calmStyle);
    document.querySelectorAll<HTMLMediaElement>("video,audio").forEach((m) => {
      if (!m.muted) { m.muted = true; mutedByUs.add(m); }
      if (!m.paused) { m.pause(); pausedByUs.add(m); }
    });
  } else {
    calmStyle.remove();
    mutedByUs.forEach((m) => (m.muted = false)); mutedByUs.clear();
    pausedByUs.forEach((m) => void m.play().catch(() => {})); pausedByUs.clear();
  }
}

function scan() {
  document.querySelectorAll("video").forEach((v) => trackVideo(v));
  if (settings.calm) applyCalm();
}

function stats() {
  const q = (s: string) => document.querySelectorAll(s).length;
  const staticScore = scoreStatic({
    autoplayVideos: [...document.querySelectorAll("video")].filter((v) => v.autoplay).length,
    autoplayAudio: [...document.querySelectorAll("audio")].filter((a) => a.autoplay).length,
    infiniteAnimations: document.getAnimations().filter((a) => (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).length,
    animatedGifs: [...document.images].filter((i) => /\.gif(\?|$)/i.test(i.src)).length,
    scrollEffects: q("[data-scroll],[data-aos],[data-parallax]"),
    blinkOrMarquee: q("blink,marquee"),
  });
  const liveScore = scoreLive({
    minutes: (performance.now() - t0) / 60000, flagEvents: live.flagEvents,
    engagedSeconds: live.engagedMs / 1000, audioOnsets: live.audioOnsets,
  });
  return { static: staticScore, live: liveScore, videos: videos.size, unanalysed, engaged: engagedNow > 0 };
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  if (msg?.type === "stats") reply(stats());
});
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== "sync") return;
  const was = settings.calm;
  for (const k of Object.keys(ch)) if (k in settings && (k !== "profile" || ch[k].newValue in PROFILES)) (settings as any)[k] = ch[k].newValue;
  if (settings.calm !== was) applyCalm();
});

void chrome.storage.sync.get(settings).then((s) => {
  settings = { ...settings, ...s };
  scan();
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
});

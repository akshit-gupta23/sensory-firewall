import { FlashDetector, PROFILES, cellLuminance, cellRedness } from "@sf/engine";

declare const sf: { source(): Promise<string | null> };
const W = 64, H = 36, FPS = 20;
const profile = PROFILES["photosensitive-strict"];

async function main() {
  const id = await sf.source();
  if (!id) return;
  // Chromium-only constraint keys for screen capture; the typings do not know them.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { mandatory: { chromeMediaSource: "desktop", chromeMediaSourceId: id, maxFrameRate: FPS } },
  } as unknown as MediaStreamConstraints);
  const v = document.createElement("video");
  v.srcObject = stream; v.muted = true; await v.play();
  const ctx = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true })!;
  const cells = new Float32Array(64);
  const red = new Float32Array(64);
  const det = new FlashDetector(profile.flash);
  const dim = document.getElementById("dim")!;
  const timer = setInterval(() => {
    if (!v.videoWidth) return;
    ctx.drawImage(v, 0, 0, W, H);
    const px = ctx.getImageData(0, 0, W, H).data;
    const r = det.push(cellLuminance(px, W, H, cells), performance.now(), cellRedness(px, W, H, red));
    dim.style.opacity = r.engaged ? String(0.5 * profile.smoothing + 0.3) : "0";
  }, 1000 / FPS);
  stream.getVideoTracks()[0].onended = () => { clearInterval(timer); dim.style.opacity = "0"; };
}
void main();

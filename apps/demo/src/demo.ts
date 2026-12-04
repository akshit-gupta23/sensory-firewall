import { FlashDetector, PROFILES, cellLuminance, cellRedness } from "@sf/engine";

const W = 64, H = 36, MAX_MS = 3000; // hard cap: no test runs longer than 3 s
const $ = (id: string) => document.getElementById(id)!;
const cv = $("stage") as HTMLCanvasElement;
const g = cv.getContext("2d", { willReadFrequently: true })!;
const probe = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true })!;
let running = false;

function run(hz: number) {
  if (running) return;
  running = true;
  const det = new FlashDetector(PROFILES["photosensitive-strict"].flash);
  const cells = new Float32Array(64);
  const red = new Float32Array(64);
  const t0 = performance.now();
  let peak_ = 0, flagged = false;
  const tick = () => {
    const t = performance.now() - t0;
    if (t >= MAX_MS) { // end on the dark state and stop
      g.fillStyle = "#101820"; g.fillRect(0, 0, cv.width, cv.height);
      running = false;
      $("result").textContent = `${hz} Hz test: peak ${peak_.toFixed(1)} flashes/s. ${flagged ? "Flagged." : "Not flagged."}`;
      return;
    }
    // Low-brightness flashes only (dim grey vs near-black); still a real luminance change for the detector.
    g.fillStyle = Math.floor((t / 1000) * hz * 2) % 2 ? "#5a6a74" : "#101820";
    g.fillRect(0, 0, cv.width, cv.height);
    probe.drawImage(cv, 0, 0, W, H);
    const px = probe.getImageData(0, 0, W, H).data;
    const r = det.push(cellLuminance(px, W, H, cells), t, cellRedness(px, W, H, red));
    peak_ = Math.max(peak_, r.flashesPerSec);
    flagged ||= r.flagged;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

$("ack").addEventListener("click", () => { $("gate").hidden = true; $("tests").hidden = false; });
document.querySelectorAll<HTMLButtonElement>("button[data-hz]").forEach((b) =>
  b.addEventListener("click", () => run(Number(b.dataset.hz))));

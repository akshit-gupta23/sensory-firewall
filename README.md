# Sensory Firewall

An antivirus for your nervous system: a browser extension and a desktop prototype that detect flashing visuals and sudden loud audio, then soften them before they reach you.

**Not a medical device.** The detector is a simplified approximation of the WCAG 2.3.1 general flash test. See [docs/LIMITATIONS.md](docs/LIMITATIONS.md) and [docs/CLAIMS.md](docs/CLAIMS.md).

Under heavy development so expect dynamic changes regularly.

## What is here

| Path | What it does |
|---|---|
| `packages/engine` | Pure TypeScript: luminance grid, flash detector, audio monitor, profiles, sensory score |
| `packages/vectors` | 20 synthetic test vectors and the eval runner |
| `apps/extension` | Chrome MV3 extension: dims flashing video, compresses and ducks loud audio, static-and-silent mode, score popup |
| `apps/desktop` | Electron prototype: watches the screen and dims it with a click-through overlay |
| `apps/demo` | Web page that runs safe, capped flash tests through the engine |

## Run it

```bash
npm install
npm test
npm run eval
npm run build
```
Open to contributions.

- Extension: open `chrome://extensions`, turn on Developer mode, choose Load unpacked, pick `apps/extension/dist`.
- Demo: open `apps/demo/dist/index.html`.
- Desktop: `npm install` here skips nothing, but the Electron binary must be downloaded (`npm rebuild electron` if you installed with `ELECTRON_SKIP_BINARY_DOWNLOAD=1`), then `npm start -w @sf/desktop`.

Everything runs on your device. Nothing is sent anywhere.

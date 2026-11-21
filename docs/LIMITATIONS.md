# Limitations

- Not a medical device. Do not rely on it to prevent seizures or migraines.
- The detector approximates the WCAG 2.3.1 general flash threshold. Red flash is a simplified check (saturated-red cells, delta 0.2 in a redness measure), not the full WCAG definition, and the area rule is approximate; and it has not been checked against the Harding test.
- It is biased towards false positives. It can still miss flashes that are small, fast, or below its luminance thresholds.
- Extension: cross-origin video without CORS cannot be read, so it is not analysed (the popup reports how many). Audio processing only attaches to same-origin or blob media, since rerouting cross-origin media would silence it. Flashing from CSS, canvas or WebGL is not detected; only `<video>` is.
- Extension dimming uses a CSS filter on the video, which lowers brightness and contrast; it does not remove the flash.
- Desktop: dims the whole screen rather than smoothing it. DRM-protected content may capture as black and go undetected. Capture runs at about 20 fps, so rates near that limit are under-sampled. Only the primary display is watched. The Electron app has not been run end to end in this build.
- Latency: an early guard dims on the first large-area transition, but that first frame is still shown (the check runs after capture), and a lone flash causes a brief 400 ms dim.
- Testing: only synthetic vectors and numeric tests were run. No user testing, no real-world video corpus.

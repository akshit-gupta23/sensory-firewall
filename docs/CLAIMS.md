# What we claim, and what we do not

We claim:
- The engine agrees with the expected result on all 20 synthetic vectors (`npm run eval`, see EVAL.md).
- The engine costs about 0.03 ms per 64x36 frame, luminance and redness paths included on the build machine (measured, see EVAL.md).
- Processing happens on the device.

We do not claim:
- Medical benefit, seizure prevention, or WCAG compliance.
- Exact red-flash detection (a simplified saturated-red check is included, not the full WCAG definition), small-area flashes, or flashes outside `<video>`.
- Any performance on real footage beyond the synthetic vectors.

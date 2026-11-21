# Algorithm

1. Convert sRGB to linear light, then L = 0.2126 R + 0.7152 G + 0.0722 B.
2. Reduce each frame (about 64x36) to an 8x8 grid of mean luminance (64 cells).
3. A cell transitions when luminance changes by at least 0.10 and the darker state is below 0.80.
4. A frame is an event when at least 25% of cells transition. An event counts as a flash only if its direction differs from the previous event.
5. flashesPerSec = opposing transitions in a 1000 ms window / 2. The flag is raised at 3 or more by default; profiles lower it (strict uses 2).
8. Red flash (simplified): per cell, redness is the mean of (R-G-B)/255 over pixels where R/(R+G+B) is at least 0.8. A second channel applies the same area, window and hysteresis rules to redness with a delta of 0.2 and no dark-state limit. The result is flagged if either rate reaches the threshold. This approximates, and does not implement, the WCAG red-flash definition.
6. Hysteresis: the dimmer engages when flagged, or on 2 or more events within 300 ms, and releases after 1500 ms with no event. An early guard also dims on the first large-area transition and lapses after 400 ms (`suspectMs`) if nothing follows.

Audio: RMS in dBFS (silence floor -100). An onset is a rise of at least `onsetDb` over the minimum of the previous 100 ms, at a level of at least -40 dB. The extension compresses with a DynamicsCompressor and ducks the gain on onsets.

Score: 100 is calm, 0 is intense. Calm at 75 and above, moderate at 45 and above, otherwise intense.

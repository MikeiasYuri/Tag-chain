# Stability check

Played in a browser with software rendering, 360×640, lite; the lost context and the slow network also on medium.

| Case | Result |
|---|---|
| Six runs in a row, then three quick taps on "Again" | Fine: the same geometries, textures, programs and 17 MB of heap after every run, one canvas |
| Tab hidden for 4 s | Fine: the simulation stands still, no jump on return |
| Phone turned three times during a run | Fine: canvas and view follow |
| Every answer 1.5 s late | Fine: loading screen, then menu in 5 s (medium 11 s) and run in 3 s (medium 6 s) |
| Music and duel files missing | Fine: the run starts without them |
| Damaged duel links | Fine: menu with a message; the first four of six variants are no duel at all and open the plain menu |
| **WebGL context lost in a run** | **Fixed.** The run went on without a picture. It now stands still, plays on when the picture is back, and after 5 s returns to the menu with a message |
| **No WebGL in the browser** | **Fixed.** Loading stood at 0% for ever. Now a message and a reload button |
| **The game's own code did not arrive** | **Fixed.** An empty page. Now a message and a reload button; the title shows while the code loads |

![Picture lost, no WebGL, no code, picture lost, back in the menu](screens.webp)

A given-up run is not saved, and the wallet stays as it was. Standing still changes nothing in a recording: inputs are stored by
simulation tick.

**Tests:** new `picture.test.ts` (wait, play on, give up). The screens were checked in the browser only.

**Not verified:** a real phone. After a restored context on medium one image could not be uploaded again (a browser warning, nothing
visible in the capture); the next run loads everything afresh.

**Kept inside the 230 KB start-up limit (229.9):** the debug-only tools and the styles of the duel screens now load on demand. The
place sign no longer overlaps the panel in the daily run, whose panel has one more row.

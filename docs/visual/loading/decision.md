# Loading screen: what loads before the menu, what before the run

Goal: Max by default, and everything a run needs ready before its first frame (no hitches or pop-in while playing).

## Measured (headless Chromium, SwiftShader, 390 × 780; not a phone)

Step times from `debug.loaded`, printed by `node tools/shots.mjs ../docs/visual/loading medium,max loading`.

| Screen | Lite | Medium | Max |
|---|---:|---:|---:|
| Before menu, local server | 0.25-0.38 s (compile 0.2-0.3) | 1.5-1.7 s (heroes 0.4, compile 1.0) | 1.5-2.0 s (heroes 0.4, compile 1.0-1.3) |
| Before menu, 9 Mbit/s + 150 ms (estimate of a 4G link) | 0.25 s | 3.4 s (photos 0.6, heroes 1.9) | 3.9 s (photos 1.0, heroes 1.9) |
| Before run | 0.4-0.5 s | 3.1-3.2 s (compile and 12 hidden frames 2.0-2.6) | 3.4-4.0 s (compile and hidden frames 2.4-3.3) |

On the base commit 55b98a7 the run already waited 2.7 s (medium) and 3.9 s (max) from the tap to the HUD, and the heroes and the
traffic then arrived 0.7 s into the run.

## Options

1. Everything before the menu (photos, heroes, sheets, music, compile for the run). One wait, but the run renderer is a new
   WebGL context, so its compile cannot be done early: the run would still wait about 2.5 s.
2. **Before the menu only what the title shows (photos, heroes, title compile); before the run the run's GPU work (street light,
   traffic and crowd, sheets, compile, baked tile light) and the music file. The route sheets download while the menu shows.**
3. Nothing before the menu (title draws lite first, photos swap in as before). Fastest menu, but the menu pops.

## Debate

- Art: the title shows the heroes on medium and max; option 3 swaps figures in front of the player.
- Performance: compile and uploads belong to the renderer that draws, so the run's share cannot move before the menu (1 is not shorter).
- Gameplay: a run must start with nothing left to load: 2 and 1 do that, 3 only for the run.
- Player: lite keeps a fast first menu (0.25-0.4 s); max waits about 2 s more for the menu on a 4G-like link (hero files 1.35 MB).
- Rights and privacy: no change (same shipped files, nothing new sent anywhere).

## Choice

Option 2. Rejected: 1, because it adds the sheets and music to the menu wait and still needs the run compile; 3, because the menu
figures pop in. The screen waits at most 20 s; past that the menu or the run starts with what is ready and the rest finishes in the
background (the old behaviour). The music file waits at most 4 s and is otherwise skipped.

## Addendum: network hints for Auto

Old rule: data saver, a `downlink` estimate under 2 Mbit/s or a `2g` connection type started Auto on lite. New rule: data saver and `2g`/`slow-2g` only (`baseReason` in `game/src/tier.ts`). Why: a Pixel 6 Pro on Wi-Fi started on lite although it holds Max at p50 16.8 ms; the browser's downlink is a rounded estimate of recent traffic, not capacity. A slow link is what this screen is for (progress, 20 s cap, start with what is ready) together with the offline cache, so it costs a longer first load, not lite graphics for the whole visit.

## Addendum: what the menu waited for (2026-12-24)

A phone read 2.4 s to the menu after the built ground floors landed, 1.4 s before. Both builds compared on one machine differ by about
5%, so most of that second is not explained by the code (one reading each). Three causes in the code were found and removed:

- The shop windows beside the pavement use the `shops` sheet, which the title asked for only while building its street. It arrived after
  the loading screen, so its program was compiled twice, the second time in a visible frame. The sheet now loads with the street.
- The page played five scripted opponents through before the loading screen started. A run now makes only the one it needs.
- The heroes' maps were decoded, and the street's programs submitted, one after the other. They now overlap; meshes with nothing in the
  title's place no longer link a program. The camouflage pattern is made faster, byte for byte the same.

Headless Chromium, max, processor slowed 4 times, drawing left out (software drawing hides the rest), median of 7, not a phone:

| | Before | After |
|---|---:|---:|
| Page opened to menu | 3179 ms | 2590 ms |
| of which before the loading screen | 1292 ms | 722 ms |
| Loading screen | 1954 ms | 1855 ms |
| Programs linked for the menu | 23 | 20 |

The menu's picture is identical to the pixel on lite, medium, max and comic, at the same moment of the stride. Not measured on a phone.

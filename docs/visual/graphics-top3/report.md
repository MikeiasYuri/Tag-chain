# One sun, honest night, smoother sections

Medium and max; lite keeps its look (it only gains the smoothness work). Captures in this folder: 390 by 780, headless
Chromium with software rendering, `city-8`, seed 3, the same moment before and after.

| Change | Where | Shown by |
|---|---|---|
| One sun direction for the baked street shade, figures, cars and the hero shadow, high enough to light part of the road | `skins/atmosphere.ts` `sunAt`, `visual/light.ts`, `skins/kyiv.ts` | `*-start-*`, `*-street-*`, `*-pavement-entry-*` |
| Haze in the fog's colour over the skyline, thickest at its foot | `skins/atmosphere.ts` `skyline` | `*-start-*` |
| A place's fog tint and haze darken with the hour | `render.ts` `atmosphere` | `medium-night-park-*` |
| No hero sun shadow, and no shadow pass, after sunset and underground | `visual/light.ts` `followHeroes`, `day.direct` | `max-night-street-*` |
| Section types are drawn once per route | `routes.ts` `typeAt` | table below |
| Only filled instances are uploaded when all are in view | `visual/cull.ts` | table below |
| New scenery is made a piece per frame; a bend's geometry is made ahead and swapped on the frame the path turns | `scenery.ts` `follow`, `build` | table below |

## Measured

The same 75 s run (seed 50, one frame per 1/30 s) on `main` at 9369ece and here. JavaScript time on a shared server, not
a phone, one run each and noisy; read it as a comparison only.

| | Medium before | Medium after | Max before | Max after |
|---|---|---|---|---|
| Allocated per frame, KB | 113.8 | 63.2 | 181.0 | 86.5 |
| Uploaded per frame, median KB | 67.3 | 6.0 | 17.1 | 12.6 |
| Longest frame in the 15 after a section change, ms | 27.2 | 21.9 | 31.8 | 14.0 |
| Most draw calls / triangles in the run | 27 / 39,099 | 27 / 39,099 | 29 / 89,110 | 29 / 89,110 |

The change into the courtyard is still the longest step: one section is made whole, so that its light tile is never baked half drawn.

## Not verified

Frame time and heat on a phone, and how the change of sections feels in the hand.

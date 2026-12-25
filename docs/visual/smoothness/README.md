# Load time, the hitch in a run and the quality drop

Starting point: a `?perf` screenshot, Pixel 6 Pro, max, one 43 s run on `main` at 33fc7e7: p95 17.0 ms, worst frame
425 ms, menu ready in 4.0 s, run ready in 4.1 s (shaders 2.1 s, traffic 1.1 s), quality max > medium > lite while max was drawn.

## Causes and changes

| Seen | Cause | Change |
|---|---|---|
| One long freeze in a run | On max the shadow light and the shadow map were switched on after most programs were compiled. A shadow changes the key of every lit program, so passers-by were compiled again when they first came into view, in the middle of the run. Programs, buffers and textures of anything not in the first view were also first used there. | `render.ts` `castable`: the shadow is declared before the first program. `firstDraws`: everything is drawn once, into one pixel, behind the loading screen. |
| Long load before a run | The same programs were compiled up to three times (street, then traffic, then heroes with the shadow). | One batch at the end of the loading screen, for the title only what it shows (`render.ts` `Drawn`). Heroes are read while the street is made. |
| Long load before the menu | The heroes' files waited for the street's. | `main.ts` `loadScreen` asks for both at once; the run's code is fetched while the menu shows. |
| Quality fell in a smooth run | 18 late frames within 3 s were enough, and the next drop was judged on frames of the tier still being drawn. Choosing Auto again went straight to lite. | `tier.ts` `slowRules`: 40% late in 3 s or 10% in 10 s. `main.ts` stops judging after a drop until the next run. Auto returns to the tier the drop left. |

## Measured

`node tools/hitches.mjs`, headless Chromium with software rendering, not a phone. The counts are exact; the times only compare.

| | Max before | Max after | Medium before | Medium after |
|---|---:|---:|---:|---:|
| Programs compiled for the menu | 38 | 21 | 24 | 18 |
| Programs compiled for a run | 87 | 45 | 45 | 41 |
| Programs compiled during a run | 6 | 0 | 0 | 0 |
| Programs first drawn during a run | 7 | 0 | 7 | 0 |
| Load before a run, two runs each | 5.8, 5.9 s | 4.5, 4.7 s | not repeated | not repeated |

Comic after: 61 (max) and 55 (medium) programs for a run, none during it. The picture is unchanged.

## Distant cars and the sky

On max and medium a car more than 30 m from the camera uses a plain model (1,364 triangles, medium shading), `fleet.ts`
`plainFrom`. The sky is drawn after the houses and people, at the far limit, so only its visible part is shaded.

![Before and after: medium street, max start, crossing and evening, comic](distant-cars.webp)

Largest frame found, seed 101, stepping along the route (limits 60,000 and 180,000 triangles):

| | Before | After |
|---|---:|---:|
| Medium comic, triangles | 62,153 | 44,499 |
| Max comic, triangles | 192,217 | 107,675 |
| Max classic, street, triangles | 70,434 | 52,344 |
| Live textures, medium | 30 | 30 |

Two or three draw calls more (at most 42). Reading a place on the route, a passer-by's pose and a park corner no longer
makes objects each frame. The gain of the sky order could not be told from noise in software rendering.

Images no tier loads (props, junction, three result pictures, grandmother, woman) stay: `tools/budget.mjs` requires them.

## Not verified

That the 425 ms frame was this compile: it is the only work of that size found in a run, but it was not traced on the phone.
Load times and the quality rule on a phone.

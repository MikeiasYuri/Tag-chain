# The horizon at bends

Seen on a phone: a street ended in the skyline painting, and 55 m later it turned out to bend.

![Top before, bottom after. Four steps towards a bend, then two steps half a metre apart after one](before-after.webp)

## Causes

1. **The bend was built straight.** A bend shaped the path only from 108 m before its middle. Until then its houses stood in a
   straight line, so the street ran on into the painting; then the whole bend swung into view in one frame.
2. **The view was short.** The camera always saw 113.5 m, although up to 220 m are built.
3. **No painting after a bend.** The painting stood on two sides only. After a bend the street runs along the other axis, so
   it ended in plain sky, and the painting appeared in one frame 54 m into the next section.

## Changes

- A bend shapes the path as soon as its section is next (`path.ts` `bendAt`). Nothing before the bend moves.
- The view grows by 2.5 m per metre run, up to 190 m, never past what is built and bent (`scenery.ts` `look`).
- The houses of a bend ahead fade in with their ledges instead of being cut by the end of the view.
- The painting stands on all four sides, in the same draw call.

The simulation, routes and recordings are untouched. The longer view of a straight street still ends in the painting, as meant.

## Measured

Seed 101, 5 km, every 20 m, software rendering, peak triangles before and after: lite 10,212 and 10,452 (comic 12,586 and
12,778); medium 32,897 and 36,822 (comic 45,737 and 49,771); max 60,390 and 68,382 (comic 105,569 and 121,541). Limits 15,000,
60,000 and 180,000. Draw calls at most one more, textures equal.
Share of the horizon that changes within half a metre when the path turns back after a bend: 56 to 62% before, 3% after.

**Tests:** three new in `horizon.test.ts`; its check of the fade distances now follows the moving end of the view.

**Not verified:** a phone.

The offline cache's page code now loads after the menu, which keeps the start-up size at 229.7 of 230 KB.

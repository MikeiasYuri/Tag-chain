# Horizon and panel houses: why the yard ended in the skyline image

## Root cause

**Horizon.** The skyline painting stands on cards 92 m from the camera and was drawn after the solid scenery, so it
covered everything built further away. The camera itself stopped at 110 m, a little short of the 113.7 m that are always
built. A section is 108 m long, so the house that closes the yard was first hidden by the painting and then appeared at
full height about 20 m into the yard.

**Facades.** One square picture that shows more than three storeys was laid on every 4 m of wall. That gave storeys of
1.2 m, and the picture does not repeat upwards, so there was a cut every 4 m. The ground floor was a mix of unrelated
pictures with a hard edge above it.

## Plan

1. Draw the skyline first, as a background. Nothing built can hide behind it any more.
2. The camera sees 113.5 m, which is a whole section and still inside the built scenery (`viewFar`).
3. A house across the street further on fades in between 111 and 95 m (`veilFade`) instead of jumping into view.
4. Thicker haze at the foot of the painting, in the colour of the fog, so the road runs into it without an edge.
5. A seamless strip of two whole storeys on the courtyard sheet, in cells that were not used
   (`game/tools/make-courtyard.mjs`). Walls use it at 3 m a storey (`game/src/visual/panel.ts`).
6. One plaster per house on the ground floor, a ledge between it and the upper floors, an entrance every 12 m.
7. The lit windows at night follow the new storeys.

The simulation, the route sets and the recordings are not touched. No new texture and no new download: the courtyard
sheet grew from 45,552 to 79,126 bytes (limit 81,920).

## Result

Top: before. Bottom: after. Same places, medium tier: 101 m before the yard, then 100, 87 and 80 m before its end.

![Before and after](before-after.jpg)

Night, comic style and max tier:

![Night, comic, max](night-comic-max.jpg)

`game/tests/horizon.test.ts` checks the view distance, the drawing order, that the end house is in view from the first
metre of the yard, and that the walls have whole storeys and no seams.
Sampled peaks at the joints in comic style: lite 13,230 of 15,000 triangles, medium 58,883 of 60,000.

Rollback: revert the merge commit; the previous main is `ce422ae`.

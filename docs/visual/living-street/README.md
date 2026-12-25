# People at side roads, light underground, moves without jumps

## Changes

- **Passers-by and joggers look before they cross a side road** (`visual/kerbwait.ts`). Who would meet a car waits at the kerb
  up to 7 s, crosses briskly and catches up with their own pace. Where someone stands depends on the time only, so a
  recording and a jump in time show the same street. The cars and the rules are untouched.
- **No sun line down the middle of underground entrances** (`visual/tiles.ts`). The ceiling and the first steps took half the
  light from each side of the street above. Now both halves are in its shade.
- **Moves run into each other** (`skins/poses.ts`, `visual/mh.ts`). A fall started from a standing pose and ended in one,
  a stumble, an arrest and a getaway switched in one frame.
- **The hero's contact shadow** now has the strength meant in `docs/visual/picture`: the lift of the body reset it.

![Underground entrances before and after: metro max, arcade max, metro medium comic](underground.webp)

## Measured

| | Before | After |
|---|---:|---:|
| Person inside a car, 8 routes, sampled every 5 ticks (`tests/kerbwait.test.ts`) | 705 | 4 |
| Largest turn of a joint in one tick: stumble | 0.82 rad | 0.57 rad |
| Largest turn of a joint in one tick: fall, arrest, getaway | 2.23 rad | 0.63 rad |

Plain running turns a joint by up to 0.57 rad in a tick. The feet of the heroes and passers-by are placed on the road and the
legs solved to reach them, so they do not slide. The four left over are dense two-way traffic without a gap long enough.

## Joints between sections

Looked at 8 m before and 2 m after every pair of section types on seeds 101 (medium), 202 (medium comic) and 303 (max): 126
pairs. No holes, no cars or people in walls. The only fault found was the sun line above.

## Not verified

A phone. On lite the block figures still start a fall from a standing pose.

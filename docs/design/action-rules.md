# Action rules: sprint, lunge, close calls, pickups, daily run

The rules that came with route set `city-9` (rules 9, recording version 4). Every later set, up to the current `city-18`
and the daily `city-19`, builds on them. The code is the source of truth: `game/src/simulation.ts` (`charge`, `advance`,
`step`), `game/src/config.ts` (`DashLaw`, `PickupLaw`) and `game/src/routes.ts` (what each set uses).

## Input

One input, `S`: a sprint for the runner, a lunge for the chaser. It is sent by a swipe up, Space, ArrowUp or W. Recordings
store it like a lane change; version 4 is valid only on sets with rules 9 or later, version 3 only on earlier ones.

## Dash meter

Each actor has a meter from 0 to 1000. It gains 1 every 9 ticks (60 ticks a second), so it fills from empty in 150 s.
A runner also gains 40 for each bundle; a cash trail's small bundles give their share of that.

| | `city-9` (`dash9`) | `city-12` (`dash12`) | `city-16` to `city-19` (`dash16`) |
|---|---|---|---|
| Meter at the start | 0 | 600 | 600 |
| Sprint: cost, extra speed, ticks | 1000, 2.5 m/s, 72 | the same | the same |
| Lunge: cost, extra speed, ticks | 1000, 4 m/s, 24 | 1000, 2.45 m/s, 24 | 1000, 3.308 m/s, 24 |
| Lunge recovery: ticks, speed lost | 36, 2 m/s | 36, 0.45 m/s | 36, 0.45 m/s |

- **Sprint.** A full sprint gains 3 m, as much as one hit costs. A hit ends it.
- **Lunge.** It starts only in the runner's lane and at most 2.7 m behind. The recovery follows unless a touch or a hit ended
  the lunge.
- A press that cannot start anything changes nothing and costs nothing.
- **Bots.** The runner sprints with a full meter and 30 m clear ahead in the lane, and never looks at the chaser. The chaser
  lunges from 2.6 m or closer with 3 m clear ahead.

**Design values.** The first design had a meter gain every 6 ticks, a lunge cost of 600, and 100 energy per close call and 250
per bundle. Bots make several close calls a minute, so tuning with them led to the values above and no energy per close call.
Some tests keep the design values to exercise every branch (`law` in `game/tests/rules9.test.ts`).

## Close calls

A close call is passing a blocking row in the next lane at most 30 ticks after one's own lane
change. Each one raises the combo; it ends after 240 ticks without another, or with a hit. A bundle is worth $100 without a
combo, $150 at 1 or 2 and $200 from 3 on.

## Pickups

| Pickup | For | Effect |
|---|---|---|
| Shield | runner | absorbs the next hit within 900 ticks |
| Magnet | runner | takes bundles in the lanes next to the runner's for 600 ticks |
| Radio | chaser | 500 energy, up to a full meter |

They are placed from the seed, 3 m from a half slot (halfway between two regular cash slots), and never within 3 m of a row or
a person. They block nobody. The chance per half slot depends on the stage (`stages9`); radios start with section 12.

## Daily run

`game/src/daily.ts` turns the local date into a seed from 100000 to 999999, so everyone has the same street that day. The
simulation never sees a date. The runner starts with $1,000. The streak is kept on the device only.

## Constraints

Comments and tests cite these by number.

| | Constraint |
|---|---|
| F1 | The recording of a scripted runner is longer for a larger seed. Daily and drawn seeds are so large that it would pass the 30 minute cap and be rejected, so they use a fixed length. |
| F2 | A runner's own rules read only the runner's state, inputs and route. Scripted runners are made without a chaser and must replay tick by tick against any chaser. |
| F3 | A lunge out of range or in another lane is a free no-op. A hit absorbed by the shield still resets `free`, the runner's error-free time behind the chaser's pressure. |
| F4 | While the lanes differ, a lunge never carries the chaser past the runner's catch distance (1.15 m behind). |
| F5 | No two items share a position along the route, because a row is consumed by its position. Pickups therefore stand beside the half slot, not on it, and every lane stays free. |
| F11 | `S` never reaches a run or recording on earlier rules, and a swipe up counts only while the finger moves, so the phone's home gesture is not a dash. Stage tables with pickups keep at most 8 rows, so their random salts do not overlap. |
| F12 | Textures decoded to an `ImageBitmap` must give the same bytes as the image element path (see below). |
| F16 | The images a tier requests and the list in `game/tools/budget.mjs` must match exactly, or the memory figures are wrong. |

## Texture caches

`game/src/skins/kit.ts` keeps two caches:

- **Files:** the compressed images stay for the life of the page, so a new run downloads nothing again.
- **Textures:** decoded images belong to one run. Each `ImageBitmap` is closed after its upload to the GPU and the cache is
  cleared when the run's view is disposed.

Bitmaps are decoded flipped, unpremultiplied and without colour conversion. WebGL ignores its flip and premultiply flags for an
`ImageBitmap`, so the decoder has to do it. Safari before 17 and Firefox before 98 ignore these options without an error and use
the image element instead. `game/tools/pixel-probe.mjs` compares both paths in Chromium.

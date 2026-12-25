# Full speed on stairs, the usual start again (city-16, city-17)

Found when playing city-14: the easier start is not needed, and slowing down at the metro and the underpass looks odd.

**Cause of the slowdown:** a rule, not the camera or a dropped frame. On the first and last 8 m of every section with stairs
or an escalator both roles ran at 55 % of their speed, switched on and off within one tick. The stride follows the
distance, so the legs went into slow motion too.

| | city-14 | city-16 |
|---|---|---|
| Speed on stairs and escalators | 55 % | 100 %, both roles |
| First 20 seconds | Fewer rows, half the setback | As on city-13: three rows a section, 3 m back |
| Courtyard cash, trails, road works, scooters | yes | the same |
| Lunge | 2.45 m/s | 3.308 m/s |
| Chaser's edge from minute 0 / 1 / 2 / 8 / 20 | 0.03 / 0.055 / 0.096 / 0.087 / 0.082 | 0.03 / 0.05 / 0.09 / 0.083 / 0.073 |
| People against the chaser, chance per gap by stage | 0.8 to 0.95 | 0.64 to 0.8 |

The daily run gets the same data as `city-17`.

## Why the rest had to be tuned again

- **Lunge:** the runner reached the stairs first and slowed first, so every flight pressed the two together. Many lunges
  landed there. With that gone and the old lunge, they made only 1.6-12.8 % of a runner's touches.
- **People:** at full speed the runner reaches the officers at the planned moment, when a helper has just stopped one. The
  runner meets less, so the chaser has to meet less too.

## Balance (bots, not people)

`node tools/balance.mjs --curve city-16`, 200 seeds, runner starts with $0, the autopilot runner with $1,000.

| Check (same targets as city-14) | Target | city-16 |
|---|---|---|
| Lunge share of touches, all eight pairings | 15-40 % | 21.5-37.3 % |
| Casual runner, median | 2-3.5 min | 2.78 |
| Skilled runner, median | 10-16 min | 14.43 |
| Expert runner: median, reaching 30 minutes | 12+ min, 10-30 % | 17.96, 20 % |
| Skilled chaser: median, p10, caught | 2.5-5 min, 1+ min, 90 %+ | 4.55, 2.98, 100 % |
| Skilled chaser: bribes per run | 1-3 | 1.81 |
| Runner's to chaser's load from minute 3, skilled | 0.83-1.2 | 0.83-1.02 |
| Cash offered per minute, skilled | at most $848 | $839 |

The lunge share is sensitive: the bots press at the same distance every time, so 3.305 m/s gives an expert runner 14 % and
3.31 gives 43 %. People press at different distances, so expect a smoother picture from them.

**Recordings and links:** older sets are untouched, slow stairs included, so links made on them replay. Saved chains stay
stored but are no longer matched, as after every new set.

**Rollback:** in `routes.ts`, `current` back to `city-14` and `dailySet` to `city-15`. Keep both new sets registered.

**Not verified:** a phone, the balance with people, and the headless runtime budget on this set.

# Easier start, courtyard cash, one set of rules (city-14, city-15)

> The easier start was taken back in `city-16` (`docs/steady-stairs/README.md`); the courtyard cash and the daily run's rules stay.

Normal runs move to `city-14`: city-13 with a gentler start and cash by the courtyards' parked cars. The daily run moves from
city-11 to `city-15`, the same data, so it gets the weaker lunge, the part-full ring, the trails, road works and scooters.

![Courtyard cash: lite, medium, max comic, max comic closer](yard.webp)

| | Before | Now |
|---|---|---|
| Rows to dodge in the first two sections (20 s) | 3 and 3 | 1 and at most 2 |
| A hit in the first 20 s, either role | 3 m back | 1.5 m back |
| A runner who does nothing (400 routes, autopilot chaser) | shortest 7.9 s, median 17.7 s | shortest 20.9 s, median 34.1 s |
| Courtyard car | An officer steps out behind it into the middle lane | At 58 % of the cars no officer; $40 lies 7 m before and 7 m after the car, in its side lane |
| Daily run | City-11: strong lunge, empty ring, no extras | The rules of normal runs |

- **The choice:** the middle lane past such a car is empty. The money needs two moves to the side and one back in time.
- **Trails** no longer lie in courtyards, which have their own cash now.
- **The daily run has its own set id.** Otherwise saved daily runs, all on the day's seed, would come up as opponents in normal runs.

## Balance (bots, not people)

`node tools/balance.mjs --curve city-14`, 200 seeds, runner starts with $0, the autopilot runner with $1,000. The chaser's
edge is 0.03 / 0.055 / 0.096 / 0.087 / 0.082 m/s from minute 0 / 1 / 2 / 8 / 20; late bundles, trails and people against the
chaser are a little fewer.

| Check (same targets as city-13) | Target | city-13 | city-14 |
|---|---|---|---|
| Lunge share of touches, all eight pairings | 15-40 % | 20.0-34.1 % | 19.2-30.6 % |
| Casual runner, median | 2-3.5 min | 3.3 | 3.32 |
| Casual runner, shortest tenth | | 0.63 min | 1.0 min |
| Skilled runner, median | 10-16 min | 14.7 | 12.99 |
| Expert runner: median, reaching 30 minutes | 12+ min, 10-30 % | 19.36, 10.5 % | 18.8, 14 % |
| Skilled chaser: median, p10, caught | 2.5-5 min, 1+ min, 90 %+ | 4.42, 2.82, 100 % | 4.38, 2.95, 100 % |
| Skilled chaser: bribes per run | 1-3 | 1.68 | 1.76 |
| Runner's to chaser's load from minute 3, skilled | 0.83-1.2 | 0.83-0.99 | 0.86-1.00 |
| Cash offered per minute, skilled | at most $848 | $847 | $837 |

`--no-load` is new in the tool: with `--only` it runs the survival modes side by side, in under two minutes instead of four.

**Recordings and links:** older sets are untouched, so links made on them replay. Saved chains stay stored but are no longer
matched, as after every new set.

**Rollback:** in `routes.ts`, `current` back to `city-13` and `dailySet` to `city-11`. Keep both new sets registered.

**Not verified:** a phone, a first-time player, the balance with people, and the headless runtime budget on this set.

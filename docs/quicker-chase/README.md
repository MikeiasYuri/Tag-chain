# A quicker, closer chase (city-18, city-19)

A run that speeds up, and a chaser with a reason to stay in the runner's lane.

- **Clock** (`tempo18`): the usual pace for 30 seconds, then up in straight lines to 1.15 at minute 3 and 1.3 at minute 10. The
  page plays more ticks a second; a tick stays a tick, so rules, recordings and bots do not change with it. Between ticks both
  heroes are drawn on at their last pace (`glide` in `main.ts`), so a frame with one tick and a frame with two look alike.
- **Slipstream** (`draft18`): after a second in the runner's lane, 4.4 to 30 m behind, the chaser gains 0.13 m/s until either changes
  lane or the chaser is hit. The HUD line reads *Slipstream!* meanwhile. Without it the chaser is slower than the runner for two
  minutes, so the runner shakes the chaser off by changing lanes.
- **Slalom:** three rows become road works whose free lane moves over one lane at a time; about one in three minutes of running.
- **Scooter pair:** two scooters 5 m apart ride from opposite kerbs.
- The words of the challenge screens moved to a lazy chunk (`duel-strings.ts`): critical path 229.7 of 230 KB.

## Balance (bots, not people)

`node tools/balance.mjs --curve city-18`, 200 seeds. Minutes are game time; with the clock, 16 of them last about 13.2 real ones.

| Check | Target | city-16 | city-18 |
|---|---|---|---|
| Casual runner, median | 2-3.5 min | 2.78 | 2.42 |
| Skilled runner, median | 10-16 min | 14.43 | 15.99 |
| Expert runner: median, reaching 30 minutes | 12+ min, 10-30 % | 17.96, 20 % | 17.21, 13 % |
| Skilled chaser: median, p10, caught | 2.5-5 min, 1+ min, 90 %+ | 4.55, 2.98, 100 % | 4.47, 3.17, 100 % |
| Lunge share of touches | 15-40 % | 21.5-37.3 % | **3.2-41.3 %** |
| Load, runner to chaser, from minute 3, skilled | 0.83-1.2 | 0.83-1.02 | **0.83-1.34** |
| Cash offered per minute, skilled | at most $848 | $839 | **$851** |

Outside the targets (bold): expert runners are rarely caught by a lunge, late minutes load the runner more, cash is $3 over.

**Recordings and links:** older sets are untouched, so links made on them replay. Saved chains stay stored but are no longer matched.

**Rollback:** in `routes.ts`, `current` back to `city-16` and `dailySet` to `city-17`. Keep both new sets registered.

Capture (software rendering): `run.webp`, slalom on Max and Lite, slipstream on Lite and on Medium, Comic.

**Not verified:** a phone, people instead of bots, how the quicker clock feels.

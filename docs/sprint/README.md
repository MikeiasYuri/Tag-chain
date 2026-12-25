# Sprint and lunge in normal runs (city-12)

Until now the sprint existed only in the daily run: on its rules the chaser's lunge made 51-97 % of all touches (target
15-40 %; rules in `docs/design/action-rules.md`). Normal runs now use a set of their own, `city-12`: the daily run's rules with a new tune.

![Runner: the ring turns green; sprinting; chaser's hint](sprint.webp)

| | city-11 (daily, unchanged) | city-12 (normal runs) |
|---|---|---|
| Lunge: extra speed / slow recovery | 4 / 2 m/s | 2.45 / 0.45 m/s |
| Ring at the start | empty, full after 150 s | 60 %, full after 60 s, sooner with cash |
| Chaser's edge from minute 0 / 2 / 8 / 20 | 0.015 / 0.06 / 0.09 / 0.1 | 0.02 / 0.073 / 0.091 / 0.092 |
| Autopilot runner's mistakes, minute 0 to 5 | 5 to 35 % | 7 to 38 % |

The lunge, and the autopilot table, are the tune of an earlier draft, measured again on this set. The ring's start and the edge are new.

## Balance (bots, not people)

`node tools/balance.mjs --curve city-12`, 200 seeds, runner starts with $0, the autopilot runner with $1,000.

| Check | Target | city-12 |
|---|---|---|
| Lunge share of touches, all eight pairings | 15-40 % | 23.9-36.4 % |
| Casual runner, median | 2-3.5 min | 2.29 |
| Skilled runner, median | 10-16 min | 12.38 |
| Expert runner: median, reaching 30 minutes | 12+ min, 10-30 % | 20.5, 18.5 % |
| Skilled chaser: median, p10, caught | 2.5-5 min, 1+ min, 90 %+ | 3.55, 2.71, 100 % |
| Skilled chaser: bribes per run | 1-3 | 1.34 |
| Runner's to chaser's load from minute 3 | 0.83-1.2 | 0.91-1.09 |
| Cash offered per minute, skilled | at most $848 (city-8 + 30 %) | $803 |

A runner with $1,000 saved lasts longer: casual median 7.67 min, skilled 16.22, just over that band (runner modes only).

## What else changes

- The rules bring the rest of the daily run's moves: close calls raise the value of cash, and shields, magnets and radios lie on the road.
- The hint about the ring appears when it first turns green, once per role, and goes when the move is used. It used to
  show at the start, long before the ring worked. The chaser's hint says that the runner must be right ahead.
- **Recordings and duel links are kept:** city-10 and older sets are untouched. Chains saved before this stay stored but are no
  longer matched, as after every new set.
- **The chaser's ring says what the lunge still needs.** "Ready ↑" shows only when a swipe up would start it. Before that a
  green ring reads "get closer", or "get behind the runner" when only the lane is wrong. The lunge itself is unchanged.

**Rollback:** `current` in `routes.ts` back to `city-10`. Keep city-12 registered, so that runs and links made on it still replay.

**Not verified:** how it feels on a phone, and the balance with people.

# Cash trail, scooters and road works (city-13)

Normal runs move to a set of their own, `city-13`: city-12 with three things on the street. They rework the drafts #44 (cash
trail) and #45 (scooters and road works) and ship together, so saved chains stop being matched once, not twice.

![Trail with its arrows; road works; a scooter in the comic style](extras.webp)

| | What it is | Where and how often |
|---|---|---|
| Cash trail | Three yellow arrows on the road, then five small bundles in one lane, $40 each before the combo | 10-14 % of open-air sections without a crossing, from the first minute |
| Road works | A barrier over two lanes of three; a hit is a stumble, as with an officer | 30-40 % of streets, pavements, turns and crossings, from section 6 |
| Scooter | A rider who crosses from kerb to kerb, rests, turns and rides back | 35-45 % of streets, pavements, parks and turns, from section 6 |

## What differs from the drafts

- **The trail is safe.** #44 laid it over the officer rows, so it could lead into one. Here its stretch is cleared of rows, people and pickups. It also comes from the first minute; #44 started it after two, when a casual run is often over.
- **Its arrow is paint on the road,** not a block at head height that looks like something to dodge.
- **Road works and scooters replace an officer row** instead of being added between rows. Rows stay as far apart as before, so there is always room to change lane.
- **The scooter has a rider and never jumps.** In #45 it had none, and jumped back to the start of its crossing on every cycle.

## Balance (bots, not people)

`node tools/balance.mjs --curve city-13`, 200 seeds, runner starts with $0, the autopilot runner with $1,000. The trails pay
and clear rows, so the chaser's edge is higher early (0.028 / 0.086 / 0.093 / 0.093 m/s from minute 0 / 2 / 8 / 20) and the
extra bundles after minute 15 are fewer. The sprint and the lunge are unchanged.

| Check (same targets as city-12) | Target | city-13 |
|---|---|---|
| Lunge share of touches, all eight pairings | 15-40 % | 20.0-34.1 % |
| Casual runner, median | 2-3.5 min | 3.3 |
| Skilled runner, median | 10-16 min | 14.7 |
| Expert runner: median, reaching 30 minutes | 12+ min, 10-30 % | 19.36, 10.5 % |
| Skilled chaser: median, p10, caught | 2.5-5 min, 1+ min, 90 %+ | 4.42, 2.82, 100 % |
| Skilled chaser: bribes per run | 1-3 | 1.68 |
| Runner's to chaser's load from minute 3, skilled | 0.83-1.2 | 0.83-0.99 |
| Cash offered per minute, skilled | at most $848 | $847 |

Load and cash sit at the edge of their bands: more trails or more road works need another tune.

## Start-up bundle

223.2 of 230 KB, was 229.9. The renderer needed one colour from the human meshes' file and so pulled all of it, with the
gait code, into the start. The colour now has a file of its own (`visual/rim.ts`) and that code loads with the heroes.

**Rollback:** `current` in `routes.ts` back to `city-12`. Keep city-13 registered, so that runs and links made on it still replay.

**Not verified:** how it feels on a phone, and the balance with people. The daily run got the extras later, with city-15.

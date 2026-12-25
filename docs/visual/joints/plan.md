# Joints: why the scenery had holes and cars drove into walls

## Root cause

The route is a row of 108 m sections. Each section type builds its own cross-section (street, pavement, park, courtyard
and so on) and knows nothing about the one after it. Nobody owned the joint between two sections. Four symptoms of the
same gap:

| Symptom | Example |
|---|---|
| Building lines at different distances with nothing between them, so the skyline picture shows through | street (8.5 m) to pavement (5.6 m) on the right; pavement (17 m) to street on the left; park (32 m) to anything |
| The road beside the pavement ends at the joint, its cars appear and vanish there | next section has a wall at 8.5 m, the oncoming lane is at 10.8 m |
| Walkers slide from one walking line to the next through walls | street 6.9 m to the far footway 15.5 m; courtyard 7.3 m through the gate house; park 6.6 m through the gate fence |
| The one low house of the courtyard has no neighbour's end wall behind its roof | courtyard, left, 48 to 60 m |

## Plan

1. One module describes the joint (`game/src/visual/joints.ts`): the building line on each side at a section's ends.
2. Where the line steps in, the scenery builds an end wall with windows and a roof line from the inner to the outer line.
   This is one rule for every pair, not a fix per pair.
3. The road beside the pavement turns into a side street at both ends. Cars come out of one, drive along and turn into the
   other. They slow down for the corners and are only added or removed behind the buildings.
4. Walkers have one walking line that is narrow enough for both sections at the joint and stays off furniture. On the
   pavement the left-hand walkers use the kerb side of the runner's own pavement instead of the far footway.
5. A test goes through every pair of sections that any route set can produce and looks for holes from the run camera, and
   checks that cars and walkers never touch a building line.

The simulation, the route sets and the recordings are not touched.

## Result

Captures here are of the running game: `city-8`, seed of the first opponent, medium tier, headless Chromium with software
rendering, 390 by 780 (the landscape one 1000 by 562), the same distance and tick before and after.

- `tests/joints.test.ts` covers every pair of neighbours found in all route sets (12 seeds each) on lite and medium.
- The same test found that lite left gaps at the corners of cross roads. Lite now cuts its house blocks at the corner as
  medium and max do.
- Lamps, bollards and the entry sign of the pavement moved 0.1 to 0.3 m towards the kerb to leave room for the walkers.

## Not done

- Walkers on the footways of a crossing still walk over the cross road without waiting for its cars.
- Not checked on a phone.

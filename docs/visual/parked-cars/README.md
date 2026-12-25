# Parked cars that came and went

Seen in play: at the end of the first courtyard parked cars appear and vanish at random.

![Kyiv before and after, Lviv before and after: the courtyard's gate, and a street after a bend](before-after.webp)

Three causes, all in `game/src/crowd.ts` and the same in both cities:

1. **The car at the yard's end came out of nowhere.** Cars parked in a yard's lane were drawn from the distance used for people
   (67 m on max, 39 m on medium, 31 m on lite), every other car from a whole section (108 m, on lite as far as the haze). Now they share the cars' distance.
2. **Cars at the kerb vanished for 30 m after a bend.** The street changes over to the next bend 24 m into the section after a bend
   (`path.ts` `passed`), but the kerb cars were placed anew only at half a section (54 m). In between they stood beside the
   street, up to 240 m away. They are now placed on the very frame the path changes.
3. **A car could go while the camera passed it.** Any car whose centre was within 2.3 m of the camera was left out, also one on
   the next lane. Now only a car the camera is inside of is left out (`inCar`).

The simulation, the routes and recordings are untouched.

**Tests:** three new ones in `vehicles-feedback.test.ts`; they fail on the code of before.

**Not verified:** on a phone. In the portrait captures the third cause was not visible from the middle lane.

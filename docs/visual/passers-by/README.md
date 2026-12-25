# Passers-by who came and went

Seen in play: people in the street appear and vanish, as the parked cars did (`docs/visual/parked-cars`).

![A metre before and a metre after a section border, Kyiv and Lviv; above before, below after](section-border.webp)

Causes, the same in both cities, and what is done (`game/src/crowd.ts`):

1. **Everyone changed places at a section border.** The gap between walkers came from the number of people in the runner's section, so
   at each border, about every ten seconds, all of them jumped. Now each place in the row is a person of its own, taken or empty from the seed alone; the
   section where the runner meets that place decides how likely it is taken.
2. **New people came out of nowhere 40 m ahead** (joggers 54 m, officers and others in the way 67 m on max, 39 m on medium, 31 m on
   lite). Now everyone comes into sight where the cars do: 108 m, on lite 74 m, behind its haze.
3. **The woman who stops an officer appeared beside him and vanished.** She now waits at the kerb and goes back there.
4. **On max people near the camera switched between the modelled and the block figure**, because only five of the former fitted. Now twelve do.

Farther than 40 m a person is drawn with a third of the triangles, which pays for most of the longer sight.
The simulation, routes and recordings are untouched.

**Tests:** new `passersby.test.ts` (nobody comes or goes on the way, every tier). Changed: `pedestrians.test.ts`, the walker in the
captured pavement run is found by the rule instead of at one fixed spot.

**Not verified:** on a phone.

To stay within the 230 KB of the first load, the speed effects (`visual/speedfx.ts`) now load with the particles behind the loading screen: 229.1 KB, 229.9 before.

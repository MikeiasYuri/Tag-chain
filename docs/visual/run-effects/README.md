# Run effects: cash, dust, falls and tags

Stage 4 of the graphics plan, the same in Kyiv and Lviv. View only: the simulation, routes and recordings are untouched, so saved chains and duels replay as before.

![Cash, a fall, the landing, a catch and a bribe; above before, below after](before-after.webp)

- **Cash** (`game/src/crowd.ts`): bundles are larger and greener and sway a little; a regular one is two bundles, one across the other. On medium and
  max a golden glow with slow rays stands behind each. On medium and lite they come into sight farther ahead than before.
- **Dust** (`visual/particles.ts`): a puff as each foot leaves the road, a skid at a lane change, a cloud where a body lands. Thick on the earth of
  courtyards and parks, thin in the metro and underpasses, darker in the evening.
- **Falls** (`skins/poses.ts`, `visual/mh.ts`): thrown off the feet with arms and legs flying, up again over bent knees; a stumble doubles over and
  the arms wheel. Every tier.
- **Tags**: from 3 m behind in the same lane the chaser's hand goes out for the runner. A catch gives a flash and makes the runner's back arch; a bribe
  scatters notes.

![The catch from the side](tag.webp)

All particles and glows are the one instanced draw call that was there before, with the same pool (64 on max, 24 on medium, none on lite) and no new texture.
Particle kinds are now rounded in the fragment shader: compared as interpolated values, some puffs were drawn as another kind.

**Tests:** `particles.test.ts`: new ones for footfalls, landing, bribe and glows; the catch test expects one more particle, the flash. `transitions.test.ts`: new
test of the tag; the limits on how far a joint may move in one tick are unchanged.

**Captures:** real frames, max, 390 x 780. The cash is from a run; the fall, catch and bribe were set up at a chosen moment by a capture script.

**Not verified:** on a phone.

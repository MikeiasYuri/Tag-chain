# Evening light and softer shadows

The game already had dusk and night, but only from the twentieth minute of a run, and a run lasts about one. Now the hour and the weather change from run to run, in Kyiv and in Lviv.

![Kyiv (top) and Lviv (bottom) on max: before, then evening and night, the same place](before-after.webp)

- **Hour of a run** (`src/visual/daytime.ts`, `parts`): a player's own runs take nine parts of the day in turn; the first is a bright afternoon, the second an evening. The daily run and duels take theirs from the seed, so everyone sees the same.
- **Evening**: lamps on under a violet sky, warm air at the end of the street. More windows are lit, shop windows glow and light the pavement, and the lamps light the walls beside them (`src/visual/night.ts`, `tiles.ts`).
- **Softer shadows**: a 1.1 m soft edge along the shade of the roofs, and a softer shadow under the runner and the chaser on max.
- **Lite** takes the hour and the colours only and starts no later than the evening, because it has no lamps.
- **Rules**: nothing changed. Recordings and duels replay the same.

## Cost

- No new texture, triangle or draw call. The lamps' glow was always one more call after dark.
- No shader is made during a run.
- Files needed for the first frame: 229.4 of 230 KB, as before.

## Rain, tried and dropped

The first version also had streets wet after rain, with puddles and reflections. On a phone it ran smoothly, but rain was dropped. The wet road film and the puddles are gone from the code altogether.

## Not verified

- A phone: brightness of the dry evening outdoors.

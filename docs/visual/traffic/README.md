# Cars and trams

Every car on medium and max used to be one body, stretched to four sizes. Now there are separate bodies, and Lviv's trams are smooth shells with real windows and doors.

![Before and after on max, the same frames; below, the models alone, outside the game](before-after.webp)

- **Bodies** (`src/visual/bodies.ts`): hatchback, saloon, estate and off-road car, at real size, with their own roof line, doors, lamps, grille and wheels. Proportions were read off the reference sheets in `game/assets-src/vehicles`; shapes are generic, plates blank.
- **Taxi**: the saloon in yellow or white with a roof light and a chequered band, about one car in seventeen.
- **Minibus**: the van's shell with side windows. It drives only on the road beside the pavement, about one vehicle in six there.
- **Van**: a new nose, lamps under clear covers and lighter wheels. The sliding door and its timing are as before.
- **Paints**: mostly white, silver and grey, with one or two colours per type.
- **Trams** (`src/cities/tram-look.ts`): the same parts, lengths and colours as the plain ones, now with rounded corners, tinted panes, doors, lamps, bellows and pantographs. They also stand in the shade of the houses and go dark at night.
- **Rules**: nothing changed. Cars that block a lane are still the shortest type (3.95 m, 0.71 m past the footprint at each end). Types and paints come from the seed, so recordings and duels replay the same; the car seen at a given spot may be another type than before.

## Cost

| | Before | After | Limit |
|---|---:|---:|---:|
| Max car, triangles | 6,674 | 6,054 to 6,406 | |
| Lviv street views on max, triangles | 69,208 to 83,976 | 73,758 to 87,404 | 180,000 |
| The same, draw calls | 34 to 38 | 35 to 46 | 150 |
| Lviv street views on medium, triangles | 45,299 to 56,120 | 45,467 to 59,216 | 60,000 |

Measured in software rendering, 640 by 480. A phone has not been measured.

## Limits

- Lite keeps its one plain car and the plain trams.
- Kyiv has no trams in the game, so only its cars changed.
- One photograph of the new tram could be opened this time (`Electron T5L64 Franka square 1`, Wikimedia Commons, looked at, not copied). The old tram follows the measurements of the earlier model.

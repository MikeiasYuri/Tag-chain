# Street fronts, trees and street furniture

The ground floors on medium and max used to be one flat image that blurs up close, and the trees were round clumps. Now the storey beside the player is built, in Kyiv and in Lviv.

![Before (top) and after (bottom) on max, the same frames: two streets and a park in Kyiv, two streets in Lviv](before-after.webp)

- **Ground floors** (`src/visual/fronts.ts`): doors, windows and shop windows stand back in the wall, with frames, heads, steps and ledges. Signs and awnings stand out. Each house style says where its openings are, so the shapes follow the painted ones.
- **Balconies**: slabs with real railings on max, slabs with the painted railing on medium.
- **Trees** (`src/visual/trees.ts`): a crown is a small core with sprays of leaves around it, in quieter greens. Trees now also stand along four Lviv streets.
- **Furniture** (`src/visual/furniture.ts`): benches, bins, planters, kiosks and stops. They stand on the far side of the pavement or in the parks, never in a lane.
- **Rules**: nothing changed. Recordings and duels replay the same.

## Cost

The largest of 204 frames per city along a run, phone window, software rendering:

| | Before | After | Limit |
|---|---:|---:|---:|
| Medium, Kyiv, triangles | 48,103 | 50,533 | 60,000 |
| Medium, Lviv, triangles | 50,495 | 52,140 | 60,000 |
| Medium, Lviv, wide window, triangles | 53,025 | 55,599 | 60,000 |
| Max, Kyiv, triangles | 72,583 | 81,048 | 180,000 |
| Max, Lviv, triangles | 75,687 | 84,286 | 180,000 |
| Draw calls, at most | 41 | 42 | 80 medium, 150 max |
| Files needed for the first frame | 227.4 KB | 229.1 KB | 230 KB |

Starting a run on max in Lviv, three runs of each build in turn, software rendering: no measurable difference. No new textures.

## Limits

- Lite is unchanged. The comic style keeps its simple crowns.
- The scenery may now hold 1,600 boxes instead of 900: Lviv already reached the old cap and lost some.
- Upper floors are still flat images.

## Not verified

- A phone: frame rate, start of a run, heat.

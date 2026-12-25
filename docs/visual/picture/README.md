# A clearer picture: roofs, shadows, outline, trees, facades

Before and after in pairs: max street, medium park, max crossing. Classic, comic, and close up.

![Classic](classic.webp)
![Comic](comic.webp)
![Close up: car roof on max, tree crowns on medium](close.webp)

## Causes and changes

- **Black strips on car roofs (max).** Two causes. The headliner, headrests and rear seat were wider and higher than the
  narrowing roof and stuck out of it (`vehicles.ts` `sedanPhoto`). And the clear coat darkens a surface seen at a flat angle,
  expecting a reflection map to give the light back; street cars have none, so the far half of the roof went black. The
  shader now gives the paint back with a share of the street.
- **People and cars floated.** The contact patches were faint: hero opacity 0.55 to 0.85 (in effect from the next change on, `docs/visual/living-street`), passers-by 0.55 to 0.9 and a little
  wider, car footprints about 1.6 times denser. Same patches, no new draw.
- **White outline of the hero (max).** The rim is 0.2 instead of 0.45 of the sky light, and dims with the place.
- **Crude crowns.** Leaves are worked out in the shader: light and dark tufts, gaps along the outline, gone with distance.
  No texture, no triangles. Comic keeps its clean shapes.
- **Repeating facades.** Half the buildings are mirrored, four more colour casts, side streets use all four photo styles.
- **Blurred at an angle.** Road markings are geometry and were already sharp; walls and paving were not. Anisotropy 1 to 2 on
  medium, 2 to 4 on max.
- **Dotted line along the park alley.** The alley now runs 5 cm under its shoulders.

## Measured

Five places, medium and max, both styles: draw calls and live textures are equal before and after (medium 30 textures),
triangles within 48. Frame time in software rendering, medium, anisotropy 1 and 2: 80 and 93 ms at one place, 103 and 91 ms
at another, so the difference is inside the noise.

## Not verified

The cost of anisotropy and of the leaves on a phone. If max slows down there, anisotropy in `skins/kyiv.ts` is the first to
put back.

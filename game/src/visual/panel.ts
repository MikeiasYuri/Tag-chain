/**
 * The panel house on the courtyard sheet (tools/make-courtyard.mjs): a strip of two whole storeys, one house bay wide. It
 * repeats upwards as it is and sideways mirrored, without a seam. Before, one square cell with more than three storeys
 * was laid on every 4 m of wall, so the houses had storeys of 1.2 m.
 */
export const panel = {
  /** Strip on the sheet as [u0, v0, u1, v1]. */
  uv: [8 / 768, 6 / 768, 568 / 768, 186 / 768] as [number, number, number, number],
  storey: 3,
  /** About one bay in metres; a wall is cut into a whole number of bays. */
  bay: 9.6,
  /** Ground floor height. */
  ground: 4,
}
/** Pieces of a panel wall `span` metres long from the ground floor up to `top`: offset and length along the wall, heights, strip UVs. */
export function panelWall(span: number, top: number, flip = false) {
  const out: { a: number; b: number; y0: number; y1: number; uv: [number, number, number, number] }[] = [],
    bays = Math.max(1, Math.round(span / panel.bay)),
    two = 2 * panel.storey,
    [u0, v0, u1, v1] = panel.uv
  for (let k = 0; k < bays; k++)
    for (let y = panel.ground; y < top - 0.01; y += two) {
      const y1 = Math.min(top, y + two),
        turn = (k % 2 === 1) !== flip
      out.push({ a: (span * k) / bays, b: (span * (k + 1)) / bays, y0: y, y1, uv: [turn ? u1 : u0, v0, turn ? u0 : u1, v0 + ((v1 - v0) * (y1 - y)) / two] })
    }
  return out
}

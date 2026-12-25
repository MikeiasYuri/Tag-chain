import type { Tier } from '../look'

/**
 * What stands along the streets (medium and max): benches, litter bins, planters, kiosks, stops and street trees. Boxes,
 * round rods and leaf clumps of the scenery's own instanced meshes, so no draw call, texture or shader is added. View
 * layer only: places come from the route seed. Everything keeps outside the walkers' and joggers' line; the lanes are
 * never touched. Loaded with the photo street, never on lite.
 */
export interface Yard {
  /** Box centred at (x, y, d): across, up, along; `tilt` rolls it about the path. */
  box(x: number, y: number, d: number, w: number, h: number, l: number, tint: number, tilt?: number): void
  rod(x: number, y: number, d: number, w: number, h: number, tint: number): void
  /** One leaf clump. */
  bush(x: number, y: number, d: number, size: number, tint: number): void
  tree(x: number, d: number, scale: number): void
  /** A lit lens at a place (its glow after sunset). */
  lens(x: number, y: number, d: number): void
}
/** A section to furnish. */
export interface Plot {
  kind: string
  /** Path distance where the section starts, and its index. */
  start: number
  index: number
  seed: number
  tier: Tier
  /** Building line on the left and right. */
  lines: readonly [number, number]
  /** Trees along the kerb. */
  green: boolean
  /** Whether metre j of side e is taken (a landmark, a parked car's door, a sign). */
  taken(e: number, j: number): boolean
}
const hash = (a: number, b: number, c: number) => {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 0x27d4eb2f, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  return (h ^ (h >>> 13)) >>> 0
}
const wood = 0x8a6238,
  iron = 0x2b3035,
  lamp = 0xffedb5

/** Slatted bench along the path, its back on side e; `y`: the ground under it. */
export function bench(k: Yard, x: number, d: number, e: number, y = 0, long = 1.8) {
  for (const o of [-0.17, 0, 0.17]) k.box(x + o, y + 0.45, d, 0.13, 0.05, long, wood)
  for (const o of [0.66, 0.84]) k.box(x + e * (0.24 + (o - 0.66) * 0.3), y + o, d, 0.04, 0.12, long, wood, -e * 0.24)
  for (const o of [-1, 1]) {
    k.box(x, y + 0.21, d + o * (long / 2 - 0.22), 0.46, 0.42, 0.06, iron)
    k.box(x + e * 0.24, y + 0.65, d + o * (long / 2 - 0.22), 0.05, 0.5, 0.06, iron, -e * 0.24)
  }
}
/** Round litter bin on a foot. */
export function bin(k: Yard, x: number, d: number, y = 0) {
  k.rod(x, y + 0.48, d, 0.36, 0.72, 0x3c4a44)
  k.rod(x, y + 0.86, d, 0.42, 0.06, iron)
}
/** A tub of evergreen with flowers round it. */
export function planter(k: Yard, x: number, d: number, y: number, roll: number) {
  k.box(x, y + 0.22, d, 0.46, 0.44, 0.46, [0x9a9488, 0x7a4a38, 0x4a4f54][roll % 3])
  k.bush(x, y + 0.74, d, 0.72, [0x3c6a2c, 0x4a7430, 0x5a7430][(roll >>> 3) % 3])
}
/** A small street kiosk, its window towards the path; 2.6 m along it and 1.7 m deep. */
export function kiosk(k: Yard, x: number, d: number, e: number, y: number, roll: number) {
  const body = [0x4f7a68, 0x8f4a46, 0x4f6c8c, 0xa08a5c][roll % 4],
    face = x - e * 0.85
  k.box(x, y + 0.08, d, 1.8, 0.16, 2.7, 0x8c877d)
  k.box(x, y + 0.6, d, 1.7, 0.9, 2.6, body)
  // Goods behind the glass, the posts round it, and the end the runner sees first.
  k.box(x + e * 0.1, y + 1.55, d, 1.44, 1, 2.44, 0x2a333a)
  for (let n = 0; n < 8; n++)
    k.box(face + e * 0.1, y + 1.26 + (n % 2) * 0.36, d - 1 + (n >> 1) * 0.62 + (n % 2) * 0.1, 0.04, 0.27, 0.2 + ((roll >>> n) & 1) * 0.12, [0xb9a65c, 0x9a5148, 0xd8d2c4, 0x6a8898, 0xb08058, 0xcac0ac][(n * 5 + roll) % 6])
  for (const o of [-1, 1]) for (const p of [-1, 1]) k.box(x + p * 0.81, y + 1.55, d + o * 1.26, 0.08, 1, 0.08, body)
  k.box(face - e * 0.12, y + 1.08, d, 0.34, 0.05, 2.5, 0xb9b2a4)
  // Roof slab with a board under its edge, a lamp strip and a striped awning.
  k.box(x - e * 0.1, y + 2.36, d, 2.1, 0.14, 2.9, 0x3a3f44)
  k.box(face - e * 0.06, y + 2.16, d, 0.1, 0.26, 2.6, body)
  k.box(face - e * 0.08, y + 2.0, d, 0.14, 0.04, 2.2, lamp)
  for (let n = 0; n < 6; n++) k.box(face - e * 0.5, y + 1.98, d - 1.1 + n * 0.44, 0.9, 0.04, 0.44, n % 2 ? 0xece4d2 : body, -e * 0.35)
  k.lens(face - e * 0.2, y + 1.95, d)
}
/** A stop: a glazed shelter with a bench, open to the road, and a pole with a plain blue plate at the kerb (`kerb`). */
export function stop(k: Yard, x: number, d: number, e: number, y: number, kerb: number) {
  const back = x + e * 0.65
  for (const o of [-2, 0, 2]) k.box(back, y + 1.25, d + o, 0.08, 2.5, 0.08, iron)
  for (const o of [-2, 2]) k.box(x - e * 0.6, y + 1.25, d + o, 0.07, 2.5, 0.07, iron)
  // Panes: a pale lower band and a clear strip above, so the wall behind still shows.
  for (const o of [-1, 1]) {
    k.box(back, y + 0.62, d + o, 0.03, 0.8, 1.9, 0x8fa6ae)
    k.box(back, y + 2.2, d + o, 0.03, 0.3, 1.9, 0x8fa6ae)
  }
  // The far end is a lit board without lettering.
  k.box(x, y + 1.3, d + 2, 1.1, 1.8, 0.12, 0x30363c)
  k.box(x, y + 1.3, d + 1.93, 0.96, 1.62, 0.02, 0xd8e0dc)
  k.box(x, y + 1.02, d + 1.915, 0.8, 0.7, 0.02, 0x3f7f9a)
  k.box(x, y + 1.72, d + 1.915, 0.5, 0.34, 0.02, 0xe0a840)
  k.box(x - e * 0.05, y + 2.55, d, 1.6, 0.1, 4.5, 0x3a4147)
  k.box(x - e * 0.05, y + 2.48, d, 0.1, 0.04, 3.4, lamp)
  k.lens(x, y + 2.42, d)
  bench(k, x + e * 0.3, d - 0.6, e, y, 2.2)
  k.rod(kerb, y + 1.35, d - 3.2, 0.08, 2.7, 0x5a5e66)
  k.box(kerb, y + 2.5, d - 3.2, 0.5, 0.56, 0.05, 0x1f5fbf)
  k.box(kerb, y + 2.42, d - 3.24, 0.3, 0.22, 0.02, 0xf4f4f4)
}

/** Everything of one street or pavement section. */
export function furnish(k: Yard, p: Plot) {
  const max = p.tier === 'max',
    roll = (n: number) => hash(p.seed, p.index, n),
    free = (e: number, j: number, half: number) => !p.taken(e, j - half) && !p.taken(e, j) && !p.taken(e, j + half)
  if (p.kind === 'pavement') {
    // Beside the runner: tubs at the piers between the shops. Across the road: trees, a stop or a kiosk, benches.
    for (let j = 8; j < 104; j += max ? 12 : 24) if (roll(j) % 3) planter(k, 5.24, p.start + j, 0.15, roll(j))
    const at = 34 + (roll(1) % 3) * 12
    for (let j = 22; j < 90; j += 12) {
      const d = p.start + j
      if (!free(-1, j, 3)) continue
      if (j === at) stop(k, -15.8, d, -1, 0.15, -14.35)
      else if (roll(j + 200) % 4 === 0) kiosk(k, -15.9, d, -1, 0.15, roll(j))
      else if (max || j % 24 === 10) k.tree(-15.1, d, 0.72)
      if (max && roll(j + 300) % 2) bench(k, -16.4, d + 6, -1, 0.15)
    }
    return
  }
  if (p.kind !== 'street') return
  for (const e of [-1, 1]) {
    const line = p.lines[e < 0 ? 0 : 1],
      wide = line > 12
    if (wide) {
      // A lawn or a square: a stop, a kiosk and benches at its edge.
      const at = 20 + (roll(e + 10) % 4) * 12,
        news = at + 24
      if (free(e, at, 3)) stop(k, e * 9.6, p.start + at, e, 0.16, e * 6)
      if (free(e, news, 3)) kiosk(k, e * 9.7, p.start + news, e, 0.16, roll(e + 20))
      for (let j = 12; j < 100; j += max ? 12 : 24) if (Math.abs(j - at) > 5 && Math.abs(j - news) > 5 && free(e, j, 2)) bench(k, e * 9.1, p.start + j, e, 0.16)
    } else
      for (let j = 12; j < 100; j += 12) {
        // Against the wall between two houses: a bench with a tub beside it, or a tub.
        const r = roll(j + e * 7),
          d = p.start + j
        if (!free(e, j, 2.4)) continue
        if (r % 3 === 0 && (max || j % 24 === 0)) {
          bench(k, e * 8.16, d, e, 0.15)
          planter(k, e * 8.18, d + 1.5, 0.15, r)
        } else if (max && r % 3 === 1) planter(k, e * 8.18, d, 0.15, r)
      }
    for (let j = 25; j < 100; j += 48) if (free(e, j, 1)) bin(k, e * 5.95, p.start + j, 0.15)
    // Small trees at the kerb, between the lamps, the signs and the parked cars' doors.
    if (p.green && (max || e > 0)) for (const j of max ? [18, 30, 54, 66, 90] : [30, 66]) if (free(e, j, 1.5)) k.tree(e * 6.2, p.start + j, 0.6)
  }
}
/** The kit the scenery hands over to: everything here. */
export const furniture = { furnish, bench, bin }

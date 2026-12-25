// The fork's scenery (docs/fork): a park whose alley parts in two. Only a run meets one, so this file loads with a run.
import type * as T from 'three'
import { alley, parted } from '../fork'
import { length, segments, type Route } from '../routes'
import type { Mesher, UV } from '../skins/kit'
import type { streetTiles } from './tiles'
import { treeSeed } from './trees'

type V = [number, number, number]

/** What the street builder (scenery.ts) lends to a section: its brushes work in path coordinates. */
export interface Kit {
  route: Route
  lite: boolean
  mesh(mat: T.Material): Mesher
  point(x: number, y: number, d: number): V
  flat(mat: T.Material, l: number, r: number, d0: number, d1: number, y: number, tint: number): void
  side(mat: T.Material, x: number, d0: number, d1: number, y0: number, y1: number, tint: number, uv?: UV): void
  tiled(mat: T.Material, l: number, r: number, d0: number, d1: number, y: number, size: number, n: number): void
  box(x: number, y: number, d: number, w: number, h: number, l: number, tint: number, tilt?: number): void
  rod(x: number, y: number, d: number, w: number, h: number, tint: number): void
  lens(x: number, y: number, d: number): void
  tree(x: number, d: number, seed: number, scale: number, lamps: readonly (readonly [number, number])[], outward: number): void
  cell(n: number, rx?: number, ry?: number): UV
  baked?: Pick<ReturnType<typeof streetTiles>, 'canopy' | 'streetLamp'>
  bench?: (x: number, d: number, facing: number) => void
  paint: T.Material
  road: T.Material
  pavement: T.Material
}

/**
 * A park whose alley parts in two (`fork.ts`): the shortcut in asphalt, the long way in pale paving, an island with clipped
 * hedges and trees between them, coloured boards over the entry and arrows on the ground that say which is which.
 */
export function parting(kit: Kit, start: number, sheet?: T.Material) {
  const { route, lite, mesh, point, flat, side, tiled, box, rod, lens, tree, cell, baked, bench, paint, road, pavement } = kit
  const half = 3.9,
    end = start + length,
    short = route.shortcut(start),
    asphalt = 0xe8542c,
    green = 0x2f9a55,
    lanes = segments.get('fork').width
  /** Quad between two lines that swing along the path: x from `l` to `r` at the near and the far end. */
  const sweep = (mat: T.Material, l0: number, r0: number, l1: number, r1: number, d0: number, d1: number, y: number, tint: number, uv: UV = [0, 0, 1, 1]) =>
    mesh(mat).quad(point(l0, y, d0), point(r0, y, d0), point(r1, y, d1), point(l1, y, d1), uv, tint)
  const upright = (mat: T.Material, x0: number, x1: number, d0: number, d1: number, y: number, tint: number, uv: UV = [0, 0, 1, 1]) =>
    mesh(mat).quad(point(x0, 0, d0), point(x1, 0, d1), point(x1, y, d1), point(x0, y, d0), uv, tint)
  // Lawn a little below the alleys, the tall hedge at the back.
  for (const e of [-1, 1]) {
    if (sheet) {
      tiled(sheet, 0, e * 13, start, end, -0.03, 2.6, 2)
      tiled(sheet, e * 13, e * 32, start, end, -0.03, 4.9, 3)
      for (let j = 0; j < length; j += 3) side(sheet, e * 32, start + j, start + j + 3, 0, 3, 0xffffff, cell(9))
    } else {
      flat(paint, 0, e * 32, start, end, -0.03, 0x6f9a4c)
      side(paint, e * 32, start, end, 0, 3, 0x3e6a34)
    }
  }
  const step = 2
  for (let j = 0; j < length; j += step) {
    const d0 = start + j,
      d1 = d0 + step,
      a = alley * parted(j),
      b = alley * parted(j + step)
    for (const e of [-1, 1]) {
      const fast = e === short,
        mat = sheet ? (fast ? road : pavement) : paint,
        tint = sheet ? (fast ? 0xffffff : 0xfff6e4) : fast ? 0x59606b : 0xd9c49a
      // Where the two still overlap, each side draws its own half.
      const l0 = Math.max(0, a - half),
        l1 = Math.max(0, b - half)
      sweep(mat, e * l0, e * (a + half), e * l1, e * (b + half), d0, d1, 0, tint, [0, 0, 1.6, step / 3])
      if (j % 4 === 0)
        for (const k of [-1.5, 1.5]) {
          const x0 = a + k * lanes,
            x1 = b + k * lanes
          if (x0 > 0) sweep(paint, e * x0 - 0.045, e * x0 + 0.045, e * x1 - 0.045, e * x1 + 0.045, d0, d1, 0.025, 0xf4eee2)
        }
      // Kerbstone rims, and the clipped hedge of the island.
      upright(paint, e * (a + half), e * (b + half), d0, d1, 0.1, 0xd8d2c8)
      if (a - half < 0.9 || b - half < 0.9) continue
      upright(paint, e * (a - half), e * (b - half), d0, d1, 0.1, 0xd8d2c8)
      const h0 = a - half - 0.35,
        h1 = b - half - 0.35
      upright(sheet ?? paint, e * h0, e * h1, d0, d1, 0.95, sheet ? 0xffffff : 0x3f6a34, sheet ? cell(9, 1, 0.4) : undefined)
      sweep(sheet ?? paint, e * (h0 - 0.6), e * h0, e * (h1 - 0.6), e * h1, d0, d1, 0.95, sheet ? 0xe4eedc : 0x4f7a3a, sheet ? cell(9, 1, 0.25) : undefined)
    }
  }
  // Trees on the island and outside, lamps and benches along the outer edges.
  const lamps: [number, number][] = []
  for (const e of [-1, 1]) for (let j = 18; j < 96; j += 24) lamps.push([e * 12, start + j])
  const plant = (x: number, d: number, scale: number) => {
    if (lite) {
      box(x, 1.4, d, 0.3, 2.8, 0.3, 0x4a3a2c)
      return box(x, 3.9, d, 2.4 * scale, 2.4, 2.4 * scale, 0x4f7a3a)
    }
    baked?.canopy(x, d, 4.4, 1.8)
    tree(x, d, treeSeed(route.seed, x, d), scale, lamps, Math.sign(x))
  }
  for (let j = 30; j < 84; j += 12) plant(j % 24 === 6 ? 0.4 : -0.4, start + j, 0.8)
  for (const e of [-1, 1]) {
    for (let j = 3; j < length; j += 12) plant(e * (15.4 + (j % 24) / 12), start + j, 0.95)
    if (!lite) for (let j = 9; j < length; j += 24) plant(e * 22, start + j, 1.05)
    for (let j = 30; j < 90; j += 24) {
      if (sheet && bench) bench(e * 12.1, start + j, e)
      else {
        box(e * 12.1, 0.45, start + j, 0.6, 0.12, 1.8, 0x7a5a3c)
        box(e * 12.4, 0.75, start + j, 0.1, 0.5, 1.8, 0x7a5a3c)
      }
    }
    // Pillars at both ends, with railings.
    for (const d of [start + 1, end - 1]) {
      box(e * 5.6, 2.2, d, 0.7, 4.4, 0.7, 0x9a958a)
      box(e * 10, 0.7, d, 8, 1.4, 0.12, 0x2a3a2a)
    }
  }
  for (const [x, d] of lite ? [] : lamps) {
    baked?.streetLamp(x, d)
    rod(x, 2.0, d, 0.1, 4.0, 0x2f3a30)
    box(x, 4.12, d, 0.26, 0.3, 0.26, 0x2f3a30)
    box(x, 4.1, d, 0.28, 0.2, 0.28, 0xffedb5)
    lens(x, 4.1, d)
    box(x, 4.31, d, 0.34, 0.06, 0.34, 0x2f3a30)
  }
  // The boards over the entry: chevrons on the shortcut's side, a bundle on the other.
  box(0, 4.55, start + 1, 11.2, 0.16, 0.16, 0x23282a)
  for (const e of [-1, 1]) {
    const fast = e === short,
      x = e * 2.75
    box(x, 3.95, start + 0.95, 4.6, 1.1, 0.1, 0xf4f4f0)
    box(x, 3.95, start + 0.88, 4.4, 0.92, 0.06, fast ? asphalt : green)
    if (fast)
      for (const k of [-1, 0, 1])
        for (const t of [-1, 1]) box(x + k * 0.9, 3.95 + t * 0.15, start + 0.82, 0.5, 0.15, 0.04, 0xffffff, t * e * -0.75)
    else {
      box(x, 3.95, start + 0.83, 1.5, 0.6, 0.04, 0xd8f0c8)
      box(x, 3.95, start + 0.8, 0.34, 0.6, 0.04, 0xf4f4f0)
    }
    // Arrows on the ground that turn off towards each alley.
    for (const j of [2.4, 4.6, 6.8])
      sweep(paint, e * 1.5, e * 2.3, e * 2.2, e * 3, start + j, start + j + 1.3, 0.03, fast ? asphalt : green)
  }
}

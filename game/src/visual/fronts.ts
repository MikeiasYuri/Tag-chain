import type { UV } from '../skins/kit'
import { facadeGrid, facadeStyles, type facadeLook } from './facade'
import { panel, type panelWall } from './panel'
import type { Tier } from '../look'

/**
 * House fronts with real depth (medium and max): doors, shop windows and the lower windows stand back in the wall, signs,
 * shop surrounds and balconies stand out from it. Everything is quads on the sheets the walls already use, in the
 * mesh the wall is in: no texture, no draw call and no shader of its own. View layer only; every choice comes from the
 * building's seeded look. Loaded with the photo street (skins/kyiv.ts), so lite never downloads it.
 */
type Range = readonly [number, number]
/** An opening of one 12 m style on a facades sheet: metres from the style's left edge and above its storey's floor line. */
export interface Opening {
  kind: 'shop' | 'door' | 'shutter' | 'window'
  x: Range
  y: Range
  /** Corners cut off an arched head: metres across and down. */
  cut?: Range
  /** What this shop shows instead of its dark window, a cell of the shops sheet; absent: chosen by the building's seed. */
  cell?: number
}
/** One style of a facades sheet, in the order of `facadeStyles`. */
export interface Front {
  ground: readonly Opening[]
  /** Painted sign boards on the ground floor: x and y ranges. */
  signs?: readonly (readonly [Range, Range])[]
  upper: readonly Opening[]
  /** Balcony painted over the middle upper window: width, slab and rail height. */
  balcony?: { x: Range; y: number; rail: number }
}
const at = (kind: Opening['kind'], a: number, b: number, y0: number, y1: number, cut?: Range, cell?: number): Opening => ({ kind, x: [a, b], y: [y0, y1], cut, cell })
const three = (a: number, b: number, y0: number, y1: number, cut?: Range) => [0, 4, 8].map((o) => at('window', a + o, b + o, y0, y1, cut))
const rows = three(1.25, 2.73, 0.6, 3.4),
  arches = three(1.28, 2.7, 0.5, 3.08, [0.4, 0.42]),
  door = at('door', 4.87, 7.19, 0, 3.86)
export const kyivFronts: readonly Front[] = [
  { ground: [at('shop', 0.32, 3.7, 0, 3.68), door, at('shop', 8.32, 11.7, 0, 3.68)], upper: rows },
  { ground: [at('shutter', 0.55, 3.5, 0, 3.05), door, at('shop', 8.32, 11.7, 0, 3.68)], signs: [[[0.4, 3.6], [3.1, 3.68]]], upper: [arches[0], arches[2]], balcony: { x: [4.5, 7.5], y: 0.95, rail: 1.05 } },
  { ground: [at('shop', 0.32, 3.7, 0, 3.68), door, at('shutter', 8.5, 11.5, 0, 3.05)], signs: [[[8.4, 11.6], [3.1, 3.68]]], upper: rows },
  { ground: [at('shop', 0.32, 3.7, 0, 3.68), at('shop', 4.32, 7.7, 0, 3.68), at('door', 8.87, 11.19, 0, 3.86)], upper: arches },
]
export const lvivFronts: readonly Front[] = [
  {
    ground: [at('shop', 0.97, 3.03, 0, 3.31, [0.55, 0.5], 6), at('door', 5.13, 6.87, 0, 3.3, [0.48, 0.45]), at('shop', 8.97, 11.03, 0, 3.31, [0.55, 0.5], -1)],
    signs: [[[0.97, 3.03], [3.43, 3.75]], [[8.97, 11.03], [3.43, 3.75]]],
    upper: three(1.28, 2.73, 0.55, 3.02),
  },
  { ground: [at('shop', 1.04, 2.98, 0, 3.2, [0.52, 0.45], -1), at('door', 5.1, 6.9, 0, 3.35, [0.5, 0.45]), at('shop', 9.03, 10.97, 0, 3.2, [0.52, 0.45], -1)], upper: three(1.3, 2.75, 0.5, 3.1) },
  {
    ground: [at('shop', 0.44, 3.55, 0, 3.2, [0.6, 0.35], 3), at('door', 5.2, 6.78, 0, 3.15, [0.4, 0.3]), at('shop', 8.44, 11.55, 0, 3.2, [0.6, 0.35], 4)],
    signs: [[[0.65, 3.38], [3.38, 3.74]], [[8.65, 11.38], [3.38, 3.74]]],
    upper: [0, 8].map((o) => at('window', 1.27 + o, 2.75 + o, 0.52, 3.18, [0.32, 0.3])),
    balcony: { x: [4.5, 7.5], y: 0.75, rail: 1 },
  },
  {
    ground: [at('shop', 0.59, 3.43, 0, 3.18, undefined, 3), at('door', 4.9, 7.1, 0, 3.47, [0.6, 0.55]), at('window', 8.69, 9.72, 1.12, 2.9), at('window', 10.25, 11.3, 1.12, 2.9)],
    signs: [[[0.55, 3.45], [3.4, 3.74]]],
    upper: [0, 8].map((o) => at('window', 1.2 + o, 2.78 + o, 0.6, 3.26, [0.42, 0.42])),
    balcony: { x: [4.3, 7.7], y: 1, rail: 1.05 },
  },
]

/** How much of the depth a tier draws. */
export interface FrontKit {
  /** Upper storeys whose windows stand back. */
  storeys: number
  /** Share of buildings with one more balcony, on a storey without a painted one. */
  balconies: number
  /** Bars in the balcony rails; else a plain dark band. */
  bars: boolean
  /** Shop surrounds, door steps and window ledges. */
  trim: boolean
  /** Two-storey rows of balconies standing out of a panel house. */
  loggias: number
}
export const frontKits: Record<Tier, FrontKit> = {
  lite: { storeys: 0, balconies: 0, bars: false, trim: false, loggias: 0 },
  medium: { storeys: 1, balconies: 0, bars: false, trim: false, loggias: 1 },
  max: { storeys: 2, balconies: 0.45, bars: true, trim: true, loggias: 3 },
}

/** Corner of a front: metres along the wall from its left end as seen from the street, height, metres out of the wall. */
export type Corner = readonly [number, number, number]
/** Takes one quad (bottom left, bottom right, top right, top left as seen from the street) on a sheet. */
export type Put = (sheet: 'wall' | 'shops', a: Corner, b: Corner, c: Corner, d: Corner, uv: UV, tint: number) => void

const shade = (c: number, k: number) => {
  let out = 0
  for (const s of [16, 8, 0]) out |= Math.min(255, Math.round(((c >> s) & 255) * k)) << s
  return out
}
/** Painted wood of the shop surrounds and sign boards. */
export const woods = [0x24433a, 0x5e2430, 0x26364f, 0x35302c, 0x7a5a2c, 0x46603c]
/** Displays a shop may have (cells of the shops sheet): bakery, flowers, café, an empty window; -1 keeps the dark photo. */
const displays = [-1, 3, 6, -1, 4, 6, 0, -1]
/** Rectangle of cell n of the shops sheet, without the frame printed round it. */
const cell = (n: number): UV => {
  const u = (n % 4) / 4,
    v = 1 - (Math.floor(n / 4) + 1) / 4
  return [u + 0.022, v + 0.024, u + 0.228, v + 0.226]
}
/** How far each kind of opening stands back, metres. */
export const setBack = { shop: 0.3, door: 0.42, shutter: 0.16, window: 0.2 }
/** Heights of the picture's ground floor and upper storey on the sheet, from the style's v. */
const ground = [0, 0.187],
  upper = [0.19, 0.15]
const lap = 0.006

type Look = ReturnType<typeof facadeLook>
/**
 * One facade block: `look`, `span` metres long, storeys up to `h`. `near`: the end the runner comes from (0 left, 1
 * right); jambs that face away from them are left out and the picture behind runs on under the wall instead.
 * `shops`: the ground floor beside the runner's own pavement, three shops from the shops sheet.
 */
export function front(put: Put, styles: readonly Front[], kit: FrontKit, look: Look, span: number, h: number, near: 0 | 1, shops: boolean) {
  const { roll, flip, cast } = look,
    [u0, v0] = facadeStyles[look.style],
    style = styles[look.style],
    // Along the wall as seen from the street, from metres on the style's picture.
    s = (o: number) => (flip ? span - o : o),
    // End of a piece (picture metres) nearer to the runner.
    first = near === (flip ? 1 : 0)
  // Clean plaster of the first style: the plain face of signs, ledges and slabs.
  const plain: UV = [facadeStyles[0][0] + 0.143, facadeStyles[0][1] + 0.29, facadeStyles[0][0] + 0.155, facadeStyles[0][1] + 0.3]
  const uvOf = (o: number, y: number, band: readonly number[]): [number, number] => [u0 + Math.min(span, Math.max(0, o)) / facadeGrid.metresPerU, v0 + band[0] + (band[1] * Math.min(4, Math.max(0, y))) / 4]
  /** Upright piece of the photo at `out`, from o0 to o1. `right`: never mirrored (lettering). */
  function photo(o0: number, o1: number, y0: number, y1: number, floor: number, out: number, tint = cast, right = false) {
    const band = floor ? upper : ground,
      [ua, va] = uvOf(o0, y0, band),
      [ub, vb] = uvOf(o1, y1, band),
      l = Math.min(s(o0), s(o1)),
      r = Math.max(s(o0), s(o1)),
      turned = flip && !right
    put('wall', [l, floor + y0, out], [r, floor + y0, out], [r, floor + y1, out], [l, floor + y1, out], [turned ? ub : ua, va, turned ? ua : ub, vb], tint)
  }
  /** A solid standing out of the wall: its front, the end towards the runner, and its top or underside. */
  function block(o0: number, o1: number, y0: number, y1: number, from: number, to: number, tint: number, under = y0 > 2.6) {
    const l = Math.min(s(o0), s(o1)),
      r = Math.max(s(o0), s(o1)),
      e = near ? r : l,
      y = under ? y0 : y1
    put('wall', [l, y0, to], [r, y0, to], [r, y1, to], [l, y1, to], plain, tint)
    if (near) put('wall', [e, y0, to], [e, y0, from], [e, y1, from], [e, y1, to], plain, shade(tint, 0.74))
    else put('wall', [e, y0, from], [e, y0, to], [e, y1, to], [e, y1, from], plain, shade(tint, 0.74))
    if (under) put('wall', [l, y, from], [r, y, from], [r, y, to], [l, y, to], plain, shade(tint, 0.5))
    else put('wall', [l, y, to], [r, y, to], [r, y, from], [l, y, from], plain, shade(tint, 1.18))
  }
  /** The photo of one storey with its openings cut out and set back. */
  function storey(floor: number, openings: readonly Opening[]) {
    let from = 0
    for (const [n, p] of openings.entries()) {
      const [a, b] = p.x,
        [y0, y1] = p.y
      if (b > span + 1e-6) break
      const depth = setBack[p.kind],
        jamb = shade(cast, 0.7)
      photo(from - (from ? lap : 0), a + lap, 0, 4, floor, 0)
      photo(a, b, y1 - lap, 4, floor, 0)
      if (y0 > 0) photo(a, b, 0, y0 + lap, floor, 0)
      // What stands in the opening; it runs on behind the wall at the end that has no jamb.
      const show = p.kind === 'shop' ? (p.cell ?? displays[(roll >>> (5 + n * 3)) & 7]) : -1,
        [q0, q1] = first ? [a - depth, b] : [a, b + depth]
      if (show >= 0) {
        const uv = cell(show),
          more = (depth * (uv[2] - uv[0])) / (b - a),
          l = Math.min(s(q0), s(q1)),
          r = Math.max(s(q0), s(q1))
        put('shops', [l, y0, -depth], [r, y0, -depth], [r, y1, -depth], [l, y1, -depth], near ? [uv[0], uv[1], uv[2] + more, uv[3]] : [uv[0] - more, uv[1], uv[2], uv[3]], 0xffffff)
      } else {
        const band = floor ? upper : ground,
          [ua, va] = uvOf(near ? a : a - depth, y0, band),
          [ub, vb] = uvOf(near ? b + depth : b, y1, band),
          l = Math.min(s(q0), s(q1)),
          r = Math.max(s(q0), s(q1))
        // Never mirrored: handles, lettering and the light in the glass stay as they are.
        put('wall', [l, floor + y0, -depth], [r, floor + y0, -depth], [r, floor + y1, -depth], [l, floor + y1, -depth], [ua, va, ub, vb], shade(cast, 0.94))
      }
      // The jamb and the head of the opening, in the plaster beside it.
      const j = s(first ? b : a),
        [cw, ch] = p.cut ?? [0, 0],
        uv: UV = [...uvOf(first ? b + 0.02 : a - 0.14, y0, floor ? upper : ground), ...uvOf(first ? b + 0.14 : a - 0.02, y1, floor ? upper : ground)]
      const l = Math.min(s(a), s(b)),
        r = Math.max(s(a), s(b))
      if (near) put('wall', [j, floor + y0, 0], [j, floor + y0, -depth], [j, floor + y1 - ch, -depth], [j, floor + y1 - ch, 0], uv, jamb)
      else put('wall', [j, floor + y0, -depth], [j, floor + y0, 0], [j, floor + y1 - ch, 0], [j, floor + y1 - ch, -depth], uv, jamb)
      put('wall', [l + cw, floor + y1, 0], [r - cw, floor + y1, 0], [r - cw, floor + y1, -depth], [l + cw, floor + y1, -depth], uv, shade(cast, 0.48))
      if (cw)
        for (const [edge, way] of [[a, 1], [b, -1]] as const) {
          // The corner over an arch: a triangle of wall and the slope under it.
          const [ua, va] = uvOf(edge, y1 - ch, floor ? upper : ground),
            [ub, vb] = uvOf(edge + way * cw, y1, floor ? upper : ground),
            foot: Corner = [s(edge), floor + y1 - ch, 0],
            head: Corner = [s(edge + way * cw), floor + y1, 0]
          put('wall', foot, head, head, [s(edge), floor + y1, 0], [ua, va, ub, vb], cast)
          put('wall', foot, head, [head[0], head[1], -depth], [foot[0], foot[1], -depth], uv, shade(cast, 0.55))
        }
      from = b
      if (!kit.trim) continue
      if (floor) block(a - 0.14, b + 0.14, floor + y0 - 0.12, floor + y0, 0, 0.16, shade(cast, 0.92))
      else if (p.kind === 'door') block(a + 0.1, b - 0.1, 0, 0.17, -depth, 0.24, 0xb9b2a6)
      else if (p.kind === 'shop' && !p.cut && show >= 0) {
        // A painted wooden surround: two posts, a panel under the window and a board over it.
        const wood = woods[(roll >>> (11 + n)) % woods.length]
        for (const o of [a - 0.12, b - 0.08]) block(o, o + 0.2, 0, y1 - 0.4, 0, 0.09, wood)
        block(a + 0.05, b - 0.05, 0, 0.5, -depth, -depth + 0.12, shade(wood, 0.8))
        block(a - 0.16, b + 0.16, y1 - 0.42, y1 + 0.1, 0, 0.2, wood)
      }
    }
    if (span - from > 1e-6) photo(from ? from - lap : 0, span, 0, 4, floor, 0)
  }
  /** A balcony: slab, two brackets, and an iron rail round it. */
  function balcony(a: number, b: number, y: number, rail: number) {
    const painted = style.balcony ?? { x: [a, b] as Range, y, rail },
      b0 = painted.x
    const iron = 0x2b2f33,
      reach = 0.8,
      slab = shade(cast, 0.8)
    block(a, b, y - 0.16, y, 0, reach, slab, true)
    const l = Math.min(s(a), s(b)) + 0.05,
      r = Math.max(s(a), s(b)) - 0.05,
      e = near ? r : l,
      out = reach - 0.05
    const along = (y0: number, y1: number) => {
      put('wall', [l, y0, out], [r, y0, out], [r, y1, out], [l, y1, out], plain, iron)
      put('wall', [e, y0, 0], [e, y0, out], [e, y1, out], [e, y1, 0], plain, iron)
    }
    if (!kit.bars) {
      // The rail painted on the sheet, standing where the real one would.
      const [ua, va] = uvOf(b0[0] + 0.05, painted.y, upper),
        [ub, vb] = uvOf(b0[1] - 0.05, painted.y + painted.rail, upper)
      put('wall', [l, y, out], [r, y, out], [r, y + rail, out], [l, y + rail, out], [ua, va, ub, vb], cast)
      const end: Corner[] = [[e, y, 0], [e, y, out], [e, y + rail, out], [e, y + rail, 0]]
      const [p, q, v, w] = near ? [end[1], end[0], end[3], end[2]] : end
      put('wall', p, q, v, w, [ua, va, ua + (ub - ua) * 0.27, vb], shade(cast, 0.74))
      return
    }
    along(y + rail - 0.07, y + rail)
    along(y + 0.06, y + 0.12)
    const bars = Math.round((r - l) / 0.24)
    for (let k = 0; k <= bars; k++) {
      const x = l + ((r - l) * k) / bars
      put('wall', [x - 0.02, y + 0.06, out], [x + 0.02, y + 0.06, out], [x + 0.02, y + rail, out], [x - 0.02, y + rail, out], plain, iron)
    }
    for (let o = 0.15; o < out; o += 0.24) put('wall', [e, y + 0.06, o - 0.02], [e, y + 0.06, o + 0.02], [e, y + rail, o + 0.02], [e, y + rail, o - 0.02], plain, iron)
    for (const x of [l + 0.35, r - 0.5]) {
      const o = flip ? span - x : x
      block(o, o + (flip ? -0.14 : 0.14), y - 0.48, y - 0.16, 0, 0.4, shade(cast, 0.7), true)
    }
  }
  if (shops) shopRow()
  else {
    storey(0, style.ground)
    // Sign boards stand out of the wall with their lettering the right way round.
    for (const [x, y] of style.signs ?? []) {
      if (x[1] > span) continue
      photo(x[0], x[1], y[0], y[1], 0, 0.13, cast, true)
      const l = Math.min(s(x[0]), s(x[1])),
        r = Math.max(s(x[0]), s(x[1])),
        e = near ? r : l
      put('wall', [l, y[0], 0], [r, y[0], 0], [r, y[0], 0.13], [l, y[0], 0.13], plain, 0x3a3630)
      put('wall', [e, y[0], 0], [e, y[0], 0.13], [e, y[1], 0.13], [e, y[1], 0], plain, 0x57504a)
    }
  }
  const high = Math.ceil(h / 4) - 1,
    extra = span > 11 && high > 1 && ((roll >>> 14) & 1023) / 1024 < kit.balconies ? 2 + ((roll >>> 3) % (high - 1)) : 0
  for (let n = 1; n <= high; n++) {
    if (n <= kit.storeys) storey(n * 4, style.upper)
    else photo(0, span, 0, 4, n * 4, 0)
    const b = style.balcony
    if (b && b.x[1] <= span && n <= kit.storeys + 1) balcony(b.x[0], b.x[1], n * 4 + b.y, b.rail)
    else if (!b && n === extra) balcony(4.7, 7.3, n * 4 + 0.42, 1)
  }

  /**
   * Shops beside the runner: three 4 m bays, each with its own window or door set back between stone piers, over a low
   * panel and under a painted board. Pictures are the shops sheet's own cells at their true size.
   */
  function shopRow() {
    const wood = woods[(roll >>> 11) % woods.length],
      n = Math.max(1, Math.round(span / 4)),
      wide = span / n,
      pier = shade(cast, 0.86),
      show = [3, 6, 4, 0, 6, 3, 1, 4]
    for (let k = 0; k < n; k++) {
      const a = k * wide + 0.3,
        b = (k + 1) * wide - 0.3,
        entry = n > 2 && k === 1,
        depth = entry ? 0.55 : 0.28,
        uv = cell(entry ? 11 : show[((roll >>> 5) + k * 3) & 7]),
        low = entry ? 0 : 0.42,
        top = 3.25,
        more = (depth * (uv[2] - uv[0])) / (b - a),
        [l, r] = near ? [a, b + depth] : [a - depth, b],
        j = near ? a : b
      put('shops', [l, low, -depth], [r, low, -depth], [r, top, -depth], [l, top, -depth], near ? [uv[0], uv[1], uv[2] + more, uv[3]] : [uv[0] - more, uv[1], uv[2], uv[3]], 0xffffff)
      if (near) put('wall', [j, 0, 0], [j, 0, -depth], [j, top, -depth], [j, top, 0], plain, shade(wood, 1.2))
      else put('wall', [j, 0, -depth], [j, 0, 0], [j, top, 0], [j, top, -depth], plain, shade(wood, 1.2))
      put('wall', [a, top, 0], [b, top, 0], [b, top, -depth], [a, top, -depth], plain, shade(wood, 0.5))
      if (low) {
        put('wall', [a, 0, -0.04], [b, 0, -0.04], [b, low, -0.04], [a, low, -0.04], plain, shade(wood, 0.9))
        put('wall', [a, low, -0.04], [b, low, -0.04], [b, low, -depth], [a, low, -depth], plain, 0xcfc6b6)
      }
    }
    // Piers in the stone of the sheet's plinth cell, the board over all of it.
    for (let k = 0; k <= n; k++) {
      const l = Math.max(0, k * wide - 0.3),
        r = Math.min(span, k * wide + 0.3)
      put('wall', [l, 0, 0], [r, 0, 0], [r, 3.25, 0], [l, 3.25, 0], plain, pier)
      if (kit.trim) {
        const w = (o: number) => (flip ? span - o : o)
        block(w(l + 0.1), w(r - 0.1), 0, 3.1, 0, 0.07, shade(cast, 0.96))
      }
    }
    block(0, span, 3.22, 4, 0, 0.12, wood, true)
  }
}

/** Balconies printed on the panel house's strip, as shares of its width and (from the top) height: open ones and glazed ones. */
const open: readonly (readonly [number, number, number, number])[] = [[0.134, 0.449, 0.265, 0.5], [0.134, 0.449, 0.765, 0.965]]
const glazed: readonly (readonly [number, number, number, number])[] = [[0.564, 0.871, 0.03, 0.465], [0.564, 0.871, 0.49, 0.95]]
/** How far the balconies of a panel house stand out, metres. */
export const loggia = 0.85
/** Balconies of the lowest `kit.loggias` rows of a panel wall (its own pieces), standing out of the wall with their own picture. */
export function loggias(put: (a: Corner, b: Corner, c: Corner, d: Corner, uv: UV, tint: number) => void, kit: FrontKit, wall: ReturnType<typeof panelWall>, near: 0 | 1, cast: number) {
  for (const p of wall) {
    if (p.y0 > panel.ground + 2 * panel.storey * (kit.loggias - 0.5) || p.y1 - p.y0 < 2 * panel.storey - 0.01) continue
    const [u0, v0, u1, v1] = p.uv,
      long = p.b - p.a,
      high = p.y1 - p.y0,
      flip = u0 > u1
    for (const [list, closed] of [[open, false], [glazed, true]] as const)
      for (const [a, b, t0, t1] of list) {
        const l = p.a + long * (flip ? 1 - b : a),
          r = p.a + long * (flip ? 1 - a : b),
          y0 = p.y1 - high * t1,
          y1 = p.y1 - high * t0,
          uv: UV = [flip ? u0 + (u1 - u0) * b : u0 + (u1 - u0) * a, v1 - (v1 - v0) * t1, flip ? u0 + (u1 - u0) * a : u0 + (u1 - u0) * b, v1 - (v1 - v0) * t0],
          e = near ? r : l,
          // The end shows the nearest third of the front's picture.
          end: UV = near ? [uv[2] - (uv[2] - uv[0]) * 0.3, uv[1], uv[2], uv[3]] : [uv[0], uv[1], uv[0] + (uv[2] - uv[0]) * 0.3, uv[3]],
          dark: UV = [uv[0], uv[1], uv[0] + (uv[2] - uv[0]) * 0.1, uv[1] + 0.004]
        put([l, y0, loggia], [r, y0, loggia], [r, y1, loggia], [l, y1, loggia], uv, cast)
        put(near ? [e, y0, loggia] : [e, y0, 0], near ? [e, y0, 0] : [e, y0, loggia], near ? [e, y1, 0] : [e, y1, loggia], near ? [e, y1, loggia] : [e, y1, 0], end, shade(cast, 0.76))
        put([l, y0, 0], [r, y0, 0], [r, y0, loggia], [l, y0, loggia], dark, shade(cast, 0.5))
        if (closed && y1 < 9) put([l, y1, loggia], [r, y1, loggia], [r, y1, 0], [l, y1, 0], dark, shade(cast, 0.9))
      }
  }
}
export type Fronts = { styles: readonly Front[]; front: typeof front; loggias: typeof loggias; kits: typeof frontKits }

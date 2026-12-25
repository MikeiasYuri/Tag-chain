import * as T from 'three'
import { rect, line, lamp, quad } from '../visual/bodies'
import { ring, Shape, type Surf, type V3 } from '../visual/shape'
import { archless, lampPhoto, listMarks, part, vehicleMaterial, type Mark, type Vehicle } from '../visual/vehicles'
import type { Tier } from '../look'

/**
 * The two trams as medium and max draw them: one smooth shell per part with rounded corners, and the cars' material on
 * it (visual/vehicles.ts), so windows mirror the street, doors have gaps and seals, and lamps sit under clear covers.
 * Same parts, lengths and colours as the plain models of `trams.ts`; no lettering, numbers or badges.
 */

/** Half cross-section from the bottom up: height, half-width. */
type Side = readonly (readonly [y: number, half: number])[]
interface Cab {
  /** How far the front stands back at a height. */
  rake: (y: number) => number
  /** Depth of the rounded front, and how square it is in plan. */
  depth: number
  square: number
}
/** Paint of a quad by its middle: height, |x|, z, and how far it faces the end (0 a flank, 1 the front). */
type Coat = (y: number, x: number, z: number, end: number) => Surf
const mix = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t))

const joint = 0.2
/** Shell of a part, l long, closed by `cab` at the front (`dir` -1), at the back (1) or by flat walls (0). */
function shell(s: Shape, l: number, side: Side, cab: Cab, dir: number, cuts: number[], coat: Coat, fine: boolean) {
  // The body stops short of a joint and leaves the bellows room.
  const end = l / 2 - joint,
    settle = 1.5,
    rows: V3[][] = []
  const row = (half: number, at: (y: number) => number) => {
    const right = side.map(([y, x]): V3 => [x * half, y, at(y)])
    const top = side[side.length - 1]
    rows.push([...right, [0, top[0] + 0.05, at(top[0])], ...right.map(([x, y, z]): V3 => [-x, y, z]).reverse()])
  }
  const e = 2 / cab.square,
    n = fine ? 7 : 3
  if (dir)
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * (Math.PI / 2),
        back = cab.depth * (1 - Math.cos(a) ** e)
      row(Math.sin(a) ** e, (y) => dir * (l / 2 - back - cab.rake(y)))
    }
  // Along the flank: the slant of the front fades out behind the driver's door.
  const from = dir ? cab.depth : 0
  const stops = [...cuts, ...(dir ? [dir * (l / 2 - from - settle), -dir * end] : [-end, end])]
    .map((z) => (dir ? (dir < 0 ? z + l / 2 : l / 2 - z) : z + l / 2))
    .filter((d) => d > from + (dir ? 0.12 : -1) && d <= l - joint + 1e-6 && (dir || d > joint - 1e-6))
    .sort((a, b) => a - b)
    .filter((d, i, all) => !i || d - all[i - 1] > 0.02)
  for (const d of stops) row(1, (y) => (dir || -1) * (l / 2 - d - (dir ? cab.rake(y) * mix(1, 0, (d - from) / settle) : 0)))
  s.grid(rows, {
    paint: (c, nrm) => (Math.abs(nrm[1]) > 0.98 && c[1] < 0.5 ? null : coat(c[1], Math.abs(c[0]), c[2], Math.min(1, Math.abs(nrm[2]) * 1.4))),
  })
  // Walls at the joints, seen past the bellows in a bend.
  for (const z of dir ? [-dir * end] : [-end, end]) {
    const top = side[side.length - 1]
    s.grid([side.map(([y, x]): V3 => [-x, y, z]), side.map(([y, x]): V3 => [x, y, z])], { toward: [0, 0, Math.sign(z)], paint: () => ({ color: 0x2a2d31, rough: 0.9 }) })
    s.grid([[[-top[1], top[0], z], [top[1], top[0], z]], [[0, top[0] + 0.05, z], [0, top[0] + 0.05, z]]], { toward: [0, 0, Math.sign(z)], paint: () => ({ color: 0x2a2d31, rough: 0.9 }) })
  }
}
const box = (s: Shape, x: number, y: number, z: number, w: number, h: number, d: number, f: Surf, pitch = 0) => void s.add(new T.BoxGeometry(w, h, d).rotateX(pitch).translate(x, y, z), f)
const plastic = (color: number, rough = 0.7): Surf => ({ color, rough, part: part.trim })
const paint = (color: number): Surf => ({ color, rough: 0.3, metal: 0.05, part: part.paint })
/** Painted or black surface that windows can be cut into. */
const frame = (color: number): Surf => ({ color, rough: 0.3, metal: 0.05, part: part.cabin })
/** Ribbed joint over the end e of a part (half of it on this part), a little narrower than the body. */
function bellows(s: Shape, l: number, side: Side, e: number, color: number, fine: boolean) {
  const rows: V3[][] = [],
    ribs = fine ? 8 : 2
  for (let k = 0; k <= ribs; k++) {
    const grow = k % 2 ? 0.995 : 0.95,
      z = e * (l / 2 - joint - 0.03 + (k * 0.256) / ribs)
    const half = side.filter(([y]) => y > 0.4).map(([y, x]): V3 => [x * grow, y, z])
    rows.push([...half, [0, half[half.length - 1][1] + 0.05 * grow, z], ...half.map(([x, y]): V3 => [-x, y, z]).reverse()])
  }
  s.grid(rows, { paint: (_c, _n, i) => plastic(i % 2 ? color : (color & 0xfefefe) >> 1, 0.9) })
}
/** Straight bar between two points. */
function bar(s: Shape, a: V3, b: V3, w: number, f: Surf, sides = 5) {
  const from = new T.Vector3(...a),
    to = new T.Vector3(...b),
    way = to.clone().sub(from)
  const g = new T.CylinderGeometry(w, w, way.length(), sides, 1, true)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize()))
  s.add(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), f)
}
/** Current collector up to the wire: one folding arm, or the older diamond. */
function collector(s: Shape, roof: number, z: number, color: number, diamond: boolean, fine: boolean) {
  const sides = fine ? 5 : 3
  const f = plastic(color, 0.5),
    dark = plastic(0x23262a),
    wire = 5.6,
    knee = (roof + wire) / 2 + 0.1
  box(s, 0, roof + 0.14, z, 1.2, 0.08, 1.5, dark)
  for (const x of [-0.5, 0.5]) for (const o of [-0.6, 0.6]) box(s, x, roof + 0.06, z + o, 0.1, 0.12, 0.1, plastic(0x8a5a3c))
  for (const e of diamond ? [-1, 1] : [1]) {
    for (const x of diamond ? [-0.45, 0.45] : [0]) {
      bar(s, [x * 0.8, roof + 0.18, z + e * 0.45], [x, knee, z + e * 0.85], diamond ? 0.022 : 0.05, f, sides)
      bar(s, [x, knee, z + e * 0.85], [x * 0.6, wire - 0.06, z + (diamond ? e * 0.08 : -0.25)], diamond ? 0.018 : 0.03, f, sides)
    }
    if (diamond) bar(s, [-0.45, knee, z + e * 0.85], [0.45, knee, z + e * 0.85], 0.018, f, sides)
  }
  for (const o of [-0.13, 0.13]) bar(s, [-0.75, wire, z + o - (diamond ? 0 : 0.25)], [0.75, wire, z + o - (diamond ? 0 : 0.25)], 0.022, dark, sides)
}
/** Bogie under the skirt: frame, and the wheels' lower halves. */
function bogie(s: Shape, z: number, half: number, fine: boolean) {
  for (const e of [-1, 1]) {
    box(s, e * (half - 0.16), 0.3, z, 0.12, 0.2, 2.1, plastic(0x26221f, 0.95))
    for (const o of [-0.85, 0.85]) s.add(new T.CylinderGeometry(0.31, 0.31, 0.1, fine ? 12 : 6, 1, !fine).rotateZ(Math.PI / 2).translate(e * (half - 0.26), 0.31, z + o), plastic(0x4a4642, 0.6))
  }
}
/** Marks for windows of the given spans; `both` flanks, or one where a door takes the other. */
const pane = (plane: 'side' | 'left' | 'right', z0: number, z1: number, y0: number, y1: number, r = 0.07): Mark => rect('glass', plane, z0, y0, z1, y1, r)

// ---- The new tram: lime yellow, black glass band, green cap over the windscreen.

const lime = 0xc3cf17,
  black = 0x0b0d10,
  green = 0x2fae93
const newSide: Side = [[0.2, 1.08], [0.44, 1.24], [0.95, 1.25], [1.4, 1.25], [2.9, 1.215], [3.0, 1.2], [3.16, 1.13], [3.28, 0.98], [3.36, 0.72]]
const newCab: Cab = { rake: (y) => (y < 0.45 ? 0.1 : y < 1 ? 0 : 0.3 * ((y - 1) / 2.4) + 0.62 * ((y - 1) / 2.4) ** 2), depth: 0.55, square: 3.4 }
/** Part k of the new tram, l long; without `fine` (medium) with about half the triangles. */
export function newLook(k: number, l: number, fine = true): Vehicle {
  const s: Vehicle = new Shape(true)
  const dir = k === 0 ? -1 : k === 4 ? 1 : 0
  const marks: Mark[] = []
  // Doors on the right of every part but the short middle one: two leaves, glass down to the floor.
  const door = k === 2 ? null : dir < 0 ? -0.6 : dir > 0 ? 0.6 : 0,
    wide = 0.72
  const cuts: number[] = []
  if (door !== null) {
    cuts.push(door - wide, door, door + wide)
    marks.push(pane('right', door - wide + 0.04, door - 0.03, 0.52, 2.86, 0.05), pane('right', door + 0.03, door + wide - 0.04, 0.52, 2.86, 0.05))
  }
  // The band of glass: panes of about 1.4 m between thin black joints; the cab's side window rises with the front.
  const ends: [number, number] = [dir < 0 ? -l / 2 + 2.15 : -l / 2 + 0.24, dir > 0 ? l / 2 - 2.15 : l / 2 - 0.24]
  const spans: ['side' | 'left' | 'right', number, number][] = []
  if (door === null) spans.push(['side', ...ends])
  else spans.push(['side', ends[0], door - wide - 0.03], ['left', door - wide + 0.03, door + wide - 0.03], ['side', door + wide + 0.03, ends[1]])
  for (const [plane, a, b] of spans) {
    const n = Math.max(1, Math.round((b - a) / 1.45))
    for (let i = 0; i < n; i++) {
      const z0 = a + ((b - a) * i) / n,
        z1 = a + ((b - a) * (i + 1)) / n
      cuts.push(z0, z1)
      marks.push(pane(plane, z0 + 0.02, z1 - 0.02, 1.47, 2.88, 0.05))
    }
  }
  const e = dir || 1
  if (dir) {
    marks.push(quad('glass', 'side', [e * (l / 2 - 2.1), 1.47, e * (l / 2 - 0.68), 1.47, e * (l / 2 - 1.16), 2.88, e * (l / 2 - 2.1), 2.88], 0.05))
    // The gap of the bumper, coupling flap and the end lamps in the black panel.
    marks.push(line(dir < 0 ? 'front' : 'rear', -0.1, 0.96, 1.2, 0.96, 0.6, 0.006))
  }
  if (dir < 0) marks.push(rect('glass', 'front', -1, 1.36, 1.0, 3.0, 0.1), lamp('front', 1, [0.66, 1.0, 1.02, 1.0, 1.08, 1.32, 0.86, 1.32]))
  if (dir > 0) marks.push(rect('glass', 'rear', -1, 1.5, 0.95, 2.86, 0.1), lamp('rear', 2, [0.94, 0.98, 1.2, 0.98, 1.2, 1.42, 1.0, 1.42]))
  s.look = { ...archless, marks }
  shell(s, l, newSide, newCab, dir, cuts, (y, x, z, end) => {
    if (y < 0.42) return plastic(0x141619)
    if (y > 3.1) return dir < 0 && z < -l / 2 + 1.75 ? paint(green) : paint(y > 3.25 ? 0xa9b0ad : lime)
    const inDoor = door !== null && Math.abs(z - door) < wide && end < 0.3
    // A lime post runs up each front corner, between the windscreen and the side glass.
    if (dir && end > 0.3) return y < 0.98 ? frame(lime) : x > (dir < 0 ? 1.04 : 0.98) - 0.03 * (y - 1) || (dir > 0 && y < 1.4) ? frame(lime) : y > 2.98 ? frame(dir < 0 ? black : lime) : frame(black)
    if (y > 1.42 && y < 2.95) return frame(black)
    return inDoor ? frame(y < 2.95 ? 0x14171b : lime) : frame(lime)
  }, fine)
  // The left flank has no door: the lower part of the doorway is painted over there.
  if (door !== null) {
    const at = (y: number, z: number): V3 => [-1.262, y, z]
    s.grid([[at(0.42, door - wide - 0.02), at(0.42, door + wide + 0.02)], [at(1.41, door - wide - 0.02), at(1.41, door + wide + 0.02)]], { toward: [-1, 0, 0], paint: () => ({ ...paint(lime) }) })
  }
  // Raised covers over the bogies of the ends and the middle.
  if (k % 2 === 0) {
    const z = -1.75 * dir,
      half = k === 2 ? 0.95 : 1.15
    for (const q of [-1, 1]) {
      const at = (w: number, y: number, x: number): V3[] => [-1, 1].map((o): V3 => [q * x, y, z + o * w])
      s.grid([at(half, 0.36, 1.25), at(half, 0.4, 1.3), at(half - 0.08, 0.72, 1.31), at(half - 0.2, 0.8, 1.25)], { toward: [q, 0, 0], paint: () => paint(0xd0da2c) })
    }
    bogie(s, z, 1.2, fine)
  }
  if (dir >= 0) bellows(s, l, newSide, -1, 0x9aa0a4, fine)
  if (dir <= 0) bellows(s, l, newSide, 1, 0x9aa0a4, fine)
  // Roof: equipment boxes behind a low lime edge.
  const long = Math.min(3.6, l * 0.55)
  box(s, 0, 3.5, dir * -0.6, 1.5, 0.24, long, plastic(0xa5abad, 0.6))
  for (let i = 0; i < (fine ? 4 : 0); i++) box(s, 0, 3.63, dir * -0.6 + (i - 1.5) * (long / 4.4), 1.2, 0.03, long / 7, plastic(0x7b8184, 0.7))
  if (k === 1) collector(s, 3.4, -1.9, 0xd9502a, false, fine)
  if (dir < 0) {
    const z = -l / 2
    const glow = (color: number): Surf => ({ color, rough: 0.6, glow: 1.1, part: part.sign })
    // Route board behind the top of the windscreen: a dark strip with lit bars.
    box(s, 0, 2.8, z + 0.6, 1.5, 0.24, 0.03, plastic(0x08090a), 0.47)
    for (const [x, w] of [[-0.5, 0.26], [0.02, 0.5], [0.52, 0.2]]) box(s, x, 2.8, z + 0.578, w, 0.12, 0.02, glow(0xff9a1c), 0.47)
    // Wiper, intake under the bumper, camera arms in place of mirrors.
    bar(s, [-0.1, 1.38, z + 0.035], [0.72, 1.5, z + 0.12], 0.014, plastic(0x050607))
    box(s, 0, 0.34, z + 0.1, 1.7, 0.13, 0.08, plastic(0x0c0d0f))
    for (const q of [-1, 1]) {
      lampPhoto(s, undefined, q * 0.86, 1.13, z + 0.06, -1, 0.06, 0.05, { color: 0xfff0d2, rough: 0.15, glow: 2.4 }, fine ? 12 : 5)
      box(s, q * 1.31, 2.72, z + 1.35, 0.2, 0.07, 0.09, plastic(0x101214))
      box(s, q * 1.4, 2.6, z + 1.35, 0.07, 0.24, 0.12, plastic(0x101214))
    }
  }
  return listMarks(s)
}

// ---- The old tram: red with a cream band, a window in every bay, round lamps.

const red = 0xa81f26,
  cream = 0xe6e0cf
const oldSide: Side = [[0.3, 0.98], [0.44, 1.08], [0.84, 1.1], [1.4, 1.1], [2.6, 1.065], [2.72, 1.04], [2.88, 0.96], [2.99, 0.78], [3.05, 0.5]]
const oldCab: Cab = { rake: (y) => (y < 0.5 ? 0.06 : y < 1.4 ? 0 : 0.17 * ((y - 1.4) / 1.6) + 0.12 * ((y - 1.4) / 1.6) ** 3), depth: 0.5, square: 3 }
/** Half k of the old tram, l long; `fine` as for the new one. */
export function oldLook(k: number, l: number, fine = true): Vehicle {
  const s: Vehicle = new Shape(true)
  const front = k === 0,
    dir = front ? -1 : 1
  const doors = front ? [-2.75, 2.45] : [-2.45, 2.75],
    wide = 0.64
  const marks: Mark[] = [],
    cuts: number[] = []
  const bays: [number, number][] = []
  const a = front ? -l / 2 + 1.35 : -l / 2 + 0.35,
    b = front ? l / 2 - 0.35 : l / 2 - 1.35
  // Panes stand between the doors on the right; the left flank has the same bays with a window in each.
  const edges = [a, ...doors.flatMap((d) => [d - wide, d + wide]), b]
  for (let i = 0; i + 1 < edges.length; i++) {
    const [p, q] = [edges[i], edges[i + 1]]
    if (i % 2) bays.push([p, q])
    else {
      const n = Math.max(1, Math.round((q - p) / 1.25))
      for (let j = 0; j < n; j++) {
        const z0 = p + ((q - p) * j) / n,
          z1 = p + ((q - p) * (j + 1)) / n
        if (z1 - z0 > 0.45) marks.push(pane('side', z0 + 0.07, z1 - 0.07, 1.5, 2.52, 0.08))
        cuts.push(z0, z1)
      }
    }
  }
  for (const [p, q] of bays) {
    const m = (p + q) / 2
    cuts.push(p, m, q)
    marks.push(pane('left', p + 0.07, q - 0.07, 1.5, 2.52, 0.08), pane('right', p + 0.07, m - 0.05, 0.8, 2.5, 0.05), pane('right', m + 0.05, q - 0.07, 0.8, 2.5, 0.05))
  }
  marks.push(quad('glass', 'side', [dir * (l / 2 - 1.28), 1.5, dir * (l / 2 - 0.52), 1.5, dir * (l / 2 - 0.62), 2.52, dir * (l / 2 - 1.28), 2.52], 0.08))
  marks.push(rect('glass', front ? 'front' : 'rear', -1, 1.5, 0.86, 2.34, 0.1))
  if (!front) marks.push(lamp('rear', 2, [0.62, 0.9, 0.9, 0.9, 0.9, 1.06, 0.62, 1.06]))
  s.look = { ...archless, marks }
  shell(s, l, oldSide, oldCab, dir, cuts, (y, x, z, end) => {
    if (y < 0.4) return plastic(0x1b1a19)
    if (y > 2.8) return paint(0x8d9296)
    const inDoor = end < 0.3 && x > 0 && doors.some((d) => Math.abs(z - d) < wide)
    if (inDoor) return frame(red)
    if (y > 0.84 && y < 1.38) return frame(cream)
    return frame(red)
  }, fine)
  // No doors on the left: the cream band runs through there.
  for (const d of doors) {
    const at = (y: number, z: number): V3 => [-1.108, y, z]
    s.grid([[at(0.84, d - wide), at(0.84, d + wide)], [at(1.38, d - wide), at(1.38, d + wide)]], { toward: [-1, 0, 0], paint: () => paint(cream) })
    // Dark rubber where the folding leaves meet, and the step below.
    box(s, 1.1, 1.55, d, 0.03, 2.1, 0.03, plastic(0x101010))
    box(s, 1.06, 0.42, d, 0.12, 0.05, 1.2, plastic(0x35332f))
  }
  // Upper sliding panes and the gutter over the windows.
  for (const q of [-1, 1]) {
    for (const { kind, plane, pts } of marks)
      if (fine && kind === 'glass' && plane === 'side' && pts[1] === pts[3] && pts[6] === pts[0]) box(s, q * 1.084, 2.18, (pts[0] + pts[2]) / 2, 0.012, 0.025, Math.abs(pts[2] - pts[0]) - 0.03, plastic(0x3a3c3f))
    box(s, q * 1.05, 2.72, -dir * 0.3, 0.05, 0.035, l - 1.5, plastic(0x7a1a1e))
  }
  bogie(s, dir * 0.55, 1.08, fine)
  bellows(s, l, oldSide, -dir, 0x54585c, fine)
  box(s, 0, 3.15, -dir * 1.7, 1.1, 0.18, 1.9, plastic(0x7d8387))
  for (const z of [-0.4, 1.6]) box(s, 0, 3.13, dir * z, 0.5, 0.12, 0.6, plastic(0x6b7074))
  if (front) collector(s, 3.05, -1.2, 0x5b2320, true, fine)
  const z = dir * (l / 2)
  for (const q of [-1, 1]) {
    // Round lamps in a chrome ring.
    if (front) {
      s.add(new T.TorusGeometry(0.12, 0.018, fine ? 6 : 3, fine ? 16 : 8).translate(q * 0.58, 1.02, z + 0.012), { color: 0x9b9fa3, rough: 0.3, metal: 0.2, part: part.trim })
      const disc = [0.115, 0.06, 0.0001].map((r, i) => ring([q * 0.58, 1.02, z - 0.012 * i + 0.006], [r, 0, 0], [0, r, 0], fine ? 14 : 8))
      s.grid(disc, { wrap: true, toward: [0, 0, -1], paint: (_c, _n, i) => (i ? { color: 0xfff2cf, rough: 0.2, glow: 1.6, part: part.sign } : { color: 0xc9ccc9, rough: 0.2, glow: 0.35, part: part.sign }) })
      box(s, q * 1.2, 2.1, z + 0.62, 0.05, 0.34, 0.16, plastic(0x141618))
      box(s, q * 1.13, 2.24, z + 0.62, 0.14, 0.03, 0.03, plastic(0x141618))
    }
    box(s, q * 0.86, 1.02, z - dir * 0.05, 0.1, 0.1, 0.05, { color: 0xe07a1c, rough: 0.4, glow: 0.15, part: part.sign })
  }
  // Route board over the windscreen, bumper bar and coupler.
  box(s, 0, 2.5, z - dir * 0.15, 1.36, 0.22, 0.05, plastic(0x17181a), dir * -0.1)
  if (front) {
    box(s, 0, 2.5, z + 0.12, 1.28, 0.16, 0.02, { color: 0xf3efe0, rough: 0.6, glow: 0.25, part: part.sign }, 0.1)
    for (const q of [-0.4, 0.32]) bar(s, [q - 0.1, 1.5, z - 0.005], [q + 0.26, 1.92, z + 0.02], 0.012, plastic(0x050607))
  }
  box(s, 0, 0.52, z - dir * 0.02, 1.5, 0.12, 0.12, plastic(0x26282b))
  box(s, 0, 0.36, z + dir * 0.12, 0.2, 0.14, 0.3, plastic(0x26282b))
  return listMarks(s)
}
/** Material of one part (parts differ by their windows alone, so all share one program); tinted panes mirror less. */
export function tramMaterial(v: Vehicle, tier: Exclude<Tier, 'lite'>) {
  const m: T.MeshStandardMaterial & { defines?: Record<string, string> } = vehicleMaterial(v.look!, tier)
  m.defines = { ...m.defines, VM_DARK: '' }
  return m
}

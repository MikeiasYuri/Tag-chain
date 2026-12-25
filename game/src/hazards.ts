// Street extras of city-13 (docs/street-extras/README.md): the cash trail, kick scooters and road works; city-14 adds cash by
// the parked cars of the courtyards (docs/first-seconds/README.md). Set data and pure
// placement: everything comes from the seeded `random` of the section, after every other encounter is in place.
import { config as c } from './config'
import { content } from './content'
import type { Item } from './world'

/** A cash trail: bundles in one lane that lead the runner along, with the road ahead of them clear. */
export interface TrailLaw {
  /** Chance per section, by stage. */
  readonly chance: readonly number[]
  readonly types: readonly string[]
  /** Bundles, metres between them, and the stretch before the first and after the last kept free of everything else. */
  readonly count: number
  readonly gap: number
  readonly clear: number
  /** Value and meter energy of one bundle as a share of a regular one. */
  readonly share: number
}
/** Something that takes the place of an officer row: chance per section, by stage, and the section types it suits. */
export interface SwapLaw {
  readonly chance: readonly number[]
  readonly types: readonly string[]
}
/** Cash beside a courtyard's parked car: one bundle before it and one after it, in its lane. */
export interface YardLaw {
  /** Chance per parked car, by stage. */
  readonly chance: readonly number[]
  /** Metres from the car to each bundle. */
  readonly gap: number
  /** Value and meter energy of one bundle as a share of a regular one. */
  readonly share: number
}
/** The street extras of a set (`RouteSet.extras`). */
export interface Extras {
  readonly trail: TrailLaw
  readonly scooter: SwapLaw
  readonly works: SwapLaw
  /** Absent: no cash by the parked cars. */
  readonly yard?: YardLaw
  /** Three road works in a row whose free lane moves over one lane each time. Absent: none. */
  readonly slalom?: SwapLaw
  /** Two scooters a few metres apart that set off from opposite kerbs. Absent: none. */
  readonly pair?: SwapLaw
}
/** Scooter ride: ticks per lane, ticks of rest at each kerb, and how far from the middle the kerbs are (lanes). */
export const ride = { pace: 24, wait: 36, kerb: 1.75 } as const
/** Ticks of one crossing. */
export const crossing = 2 * ride.kerb * ride.pace
/** Ticks of the whole ride there and back with both rests. */
export const cycle = 2 * (crossing + ride.wait)
/** Metres ahead at which the trail and both hazards are announced and drawn at the latest. */
export const seen = 45

/** Metres between the two single boards of a slalom's middle gate (no two items share a z), and between a pair of scooters. */
export const slalomStep = 0.2,
  pairStep = 5

/** Where a scooter is: lanes from the middle, driving direction, and whether it rests at the kerb. */
export function rideAt(phase: number, tick: number) {
  const t = (((tick - phase) % cycle) + cycle) % cycle
  const back = t >= cycle / 2
  const on = back ? t - cycle / 2 : t
  const rest = on >= crossing
  const u = Math.min(on / ride.pace, 2 * ride.kerb) - ride.kerb
  // At rest the rider has already turned round for the way back.
  return { u: back ? -u : u, dir: back !== rest ? -1 : 1, rest }
}

/**
 * Put a section's extras among its items. The trail comes first and clears its stretch (people, rows, pickups and
 * regular bundles), so it never leads into an obstacle. A scooter and road works each replace one plain officer row,
 * which keeps the rows as far apart as before and the number of things to dodge the same. A parked car with cash has no
 * officer behind it, so the middle lane beside it is safe and the money is in the car's own lane.
 */
export function extras(random: (k: number) => number, start: number, length: number, type: string, stage: number, items: Item[], law: Extras) {
  const { trail } = law
  if (trail.types.includes(type) && random(920) < trail.chance[stage]) {
    const span = trail.gap * (trail.count - 1)
    const z = start + trail.clear + random(921) * (length - span - 2 * trail.clear)
    const lane = Math.floor(random(922) * 3) - 1
    for (let i = items.length; i--; ) if (items[i].z > z - trail.clear && items[i].z < z + span + trail.clear) items.splice(i, 1)
    for (let n = 0; n < trail.count; n++) items.push({ z: z + n * trail.gap, lane, obstacle: content.obstacles.get('bundle'), trail: n, share: trail.share })
  }
  if (law.yard && type === 'courtyard') {
    const { chance, gap, share } = law.yard
    const cars = items.filter((a) => a.obstacle.id === 'car' && !a.vehicle)
    for (const [n, car] of cars.entries()) {
      if (!(random(950 + n) < chance[stage])) continue
      const own = (a: Item) => a === car || (a.obstacle.kind === 'officer' && a.z > car.z && a.z < car.z + gap)
      // Something else on the stretch (a regular bundle, a pickup, a person): the car stays as it is.
      if (items.some((a) => !own(a) && Math.abs(a.z - car.z) < gap + 3)) continue
      for (let i = items.length; i--; ) if (items[i] !== car && own(items[i])) items.splice(i, 1)
      for (const side of [-1, 1]) items.push({ z: car.z + side * gap, lane: car.lane, obstacle: content.obstacles.get('bundle'), share })
    }
  }
  // Three neighbouring rows, with a helper or not, become a slalom: both roles weave, and the runner shows the chaser the way.
  if (law.slalom?.types.includes(type) && random(960) < law.slalom.chance[stage]) {
    const rows = items.filter((a) => a.obstacle.kind === 'officer').sort((a, b) => a.z - b.z)
    const first = Math.floor(random(961) * (rows.length - 2))
    if (rows.length >= 3) {
      const side = random(962) < 0.5 ? -1 : 1
      const board = (z: number, lane: number, wide: number): Item => ({ z, lane, wide, obstacle: content.obstacles.get('works') })
      const gate = (z: number, free: number) => (free ? [board(z, free < 0 ? 0 : -1, 2)] : [board(z, -1, 1), board(z + slalomStep, 1, 1)])
      for (const [n, row] of rows.slice(first, first + 3).entries()) items.splice(items.indexOf(row), 1, ...gate(row.z, [side, 0, -side][n]))
      return
    }
  }
  const swap = (law: SwapLaw, salt: number, make: (row: Item) => Item) => {
    if (!law.types.includes(type) || !(random(salt) < law.chance[stage])) return
    // A row with a helper keeps its officer: the strike is a moment of its own.
    const rows = items.filter((a) => a.obstacle.kind === 'officer' && a.strike === undefined)
    if (!rows.length) return
    const row = rows[Math.floor(random(salt + 1) * rows.length)]
    items[items.indexOf(row)] = make(row)
  }
  swap(law.works, 940, ({ z }) => ({ z, lane: random(942) < 0.5 ? -1 : 0, wide: 2, obstacle: content.obstacles.get('works') }))
  if (law.pair?.types.includes(type) && random(970) < law.pair.chance[stage]) {
    const rows = items.filter((a) => a.obstacle.kind === 'officer' && a.strike === undefined && !items.some((b) => b !== a && b.z > a.z - 3 && b.z < a.z + pairStep + 3))
    if (rows.length) {
      const row = rows[Math.floor(random(971) * rows.length)]
      const ride = Math.round(((row.z - c.lead) * c.hz) / c.speed.runner) - Math.floor(random(972) * cycle)
      const one = (z: number, ride: number): Item => ({ z, lane: 0, ride, obstacle: content.obstacles.get('scooter') })
      items.splice(items.indexOf(row), 1, one(row.z, ride), one(row.z + pairStep, ride + cycle / 2))
      return
    }
  }
  swap(law.scooter, 930, ({ z }) => ({
    z,
    lane: 0,
    ride: Math.round(((z - c.lead) * c.hz) / c.speed.runner) - Math.floor(random(932) * cycle),
    obstacle: content.obstacles.get('scooter'),
  }))
}

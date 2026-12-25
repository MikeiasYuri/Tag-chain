// The fork (city-20, docs/fork/README.md): one section whose road parts into two alleys, each with all three lanes. The lane at
// the parting picks the alley. The shortcut is the faster one with more officers; the long way has cash. Pure functions.
import type { Item } from './world'
import { content } from './content'
import { config } from './config'
import type { Route } from './routes'

const { length } = config.route

/** What a set with forks says about them. */
export interface ForkLaw {
  /** Metres per second gained on the shortcut, both roles: the shorter way, as distance is counted along the road. */
  readonly speed: number
  /** Rows over the whole section on the shortcut and on the long way (those near the ends are left out). */
  readonly rows: readonly [number, number]
  /** Share of a regular bundle that each bundle of the long way's trail is worth. */
  readonly share: number
}
/**
 * Metres into the section: the alleys part (and the choice is made) at `from` and are one road again at `to`; over `bend`
 * metres at each end they swing apart and back. Nothing stands outside `first` to `last`.
 */
export const fork = { from: 8, to: 100, bend: 14, first: 26, last: 84 } as const
/** Distance of an alley's middle from the road's middle, metres. */
export const alley = 7.4
/** How far the alleys are apart at l metres into the section, 0..1. */
export function parted(l: number) {
  const t = Math.min(1, Math.max(0, Math.min(l - fork.from, fork.to - l) / fork.bend))
  return t * t * (3 - 2 * t)
}
/** Metres from the road's middle to the middle of alley `side` at route distance d (0 off a fork). View only. */
export const swing = (route: Route, d: number, side = 0) =>
  side && route.fork && route.typeAt(Math.max(0, Math.floor(d / length))).id === 'fork' ? side * alley * parted(d - Math.floor(d / length) * length) : 0
/** Trail of the long way: first bundle, count and gap (metres). */
const trail = { at: 46, count: 5, gap: 4 }
/** Keep what stands on alley `side` of a drawn section: rows for both, bundles only on the long way, with its trail. */
export function lay(items: Item[], start: number, side: number, short: boolean, share: number, lane: number): Item[] {
  const end = trail.at + (trail.count - 1) * trail.gap
  const out = items.filter((a) => {
    const l = a.z - start,
      cash = a.obstacle.kind === 'cash'
    if (l < fork.first || l > fork.last) return false
    return short ? !cash : l < trail.at - 3 || l > end + 3
  })
  if (!short)
    for (let n = 0; n < trail.count; n++) out.push({ z: start + trail.at + n * trail.gap, lane, obstacle: content.obstacles.get('bundle'), trail: n, share })
  for (const a of out) a.fork = side
  return out
}

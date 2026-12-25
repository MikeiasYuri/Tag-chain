// Where two route sections meet: the building line at a section's ends, the walkers' line across a joint, and the road
// beside the pavement, which turns into a side street at both ends. Drawing only; the simulation never reads it.
import { length, type Route } from '../routes'
import { head, places, tail, underground, type Place } from '../places'

/** Building line of the houses over a stairwell or a metro entrance. */
const over = 8.5
/** Distance of the building line from the path centre at street level at the start (or end) of a place, per side; undefined below ground. */
export function lineOf(p: Place, end: boolean): readonly [number, number] | undefined {
  if ((end ? tail(p) : head(p)) < -1) return
  return underground(p) ? [over, over] : p.walls
}
/** An end wall across the joint on side e (-1 left), from the inner line to the outer one. */
export type EndWall = { side: number; from: number; to: number }
/** How far a side street's walls run; its end is never in view (max landscape view angle included). */
export const sideReach = 44
/** End walls where section `i` starts: on each side where the building line steps in towards the path. `own`: a city's building line. */
export function endWalls(route: Route, i: number, own = (_i: number, _side: number, line: number) => line): EndWall[] {
  if (i < 1) return []
  const before = lineOf(places.get(route.typeAt(i - 1).id), true),
    here = lineOf(places.get(route.typeAt(i).id), false)
  if (!before || !here) return []
  const out: EndWall[] = []
  for (const k of [0, 1]) {
    const side = k ? 1 : -1,
      from = own(i, side, here[k]),
      to = own(i - 1, side, before[k])
    if (from < to - 0.1)
      // The pavement's side street runs along this wall on the left.
      out.push({ side, from, to: !k && route.typeAt(i - 1).id === 'pavement' ? sideReach : to })
  }
  return out
}

/** Side streets of the pavement's road, metres from either end of the section: centre, half road, building line. */
export const mouth = { centre: 7.2, half: 4, line: 14.4 }
/** Lane centres of the pavement's road: away from the camera and towards it (left of the kerb). */
export const pavementRoad = [-6.2, -10.8]
/** Cars per lane of the pavement's road. */
export const roadCars = 5
/** Corner radius, corner and road speeds (m/s), acceleration (m/s²), and where cars come and go (|x|). */
const drive = { r: 3, slow: 6, fast: [13, 12], pull: 3, out: 40 }
const quarter = (Math.PI / 2) * drive.r
const lanes = pavementRoad.map((x, k) => {
  // Right-hand traffic: the lane away from the camera takes the outer way round, the other the inner one, so they never cross.
  const o = k ? -2 : 2,
    d0 = mouth.centre - o,
    d1 = length - mouth.centre + o,
    arm = drive.out + x - drive.r,
    straight = d1 - d0 - 2 * drive.r,
    corner = arm + quarter,
    v = drive.fast[k],
    ramp = (v * v - drive.slow * drive.slow) / (2 * drive.pull),
    slowTime = corner / drive.slow,
    rampTime = (v - drive.slow) / drive.pull,
    fastTime = (straight - 2 * ramp) / v
  return { x, d0, d1, arm, straight, corner, v, ramp, slowTime, rampTime, fastTime, whole: 2 * corner + straight, time: 2 * (slowTime + rampTime) + fastTime }
})
/** Metres driven t seconds after a car of lane r came in. */
function driven(l: (typeof lanes)[number], t: number): number {
  if (t > l.time / 2) return l.whole - driven(l, l.time - t)
  if (t <= l.slowTime) return drive.slow * t
  const u = t - l.slowTime
  if (u <= l.rampTime) return l.corner + drive.slow * u + (drive.pull * u * u) / 2
  return l.corner + l.ramp + l.v * (u - l.rampTime)
}
export type RoadCar = { x: number; d: number; yaw: number; travel: number }
/**
 * Car k of lane r of pavement section `index` at `time` seconds: x, metres into the section, heading (0 away from the
 * camera, positive to the left) and metres driven. Writes into `out`. `behind`: a point this far behind the car on its
 * way (the cars of a tram).
 */
export function roadCar(index: number, r: number, k: number, time: number, out: RoadCar, behind = 0) {
  const l = lanes[r],
    t = (((time + index * 1.7 + r * 1.3 + (k * l.time) / roadCars) % l.time) + l.time) % l.time,
    s = Math.max(0, driven(l, t) - behind),
    // First half of the way: in from the side street and round the corner. Second half: the same, mirrored.
    back = s > l.whole / 2,
    q = back ? l.whole - s : s,
    a = Math.min(1, Math.max(0, (q - l.arm) / quarter)) * (Math.PI / 2),
    dir = r ? -1 : 1,
    enter = r ? l.d1 : l.d0,
    leave = r ? l.d0 : l.d1
  out.travel = s
  out.x = q < l.arm ? -drive.out + q : l.x - drive.r + drive.r * Math.sin(a)
  const along = q < l.arm ? 0 : drive.r * (1 - Math.cos(a)) + Math.max(0, q - l.corner)
  out.d = back ? leave - dir * along : enter + dir * along
  // In: from heading right (-90°) to along the road. Out: from along the road to heading left (90°).
  out.yaw = r ? (back ? -Math.PI - (Math.PI / 2 - a) : -Math.PI / 2 - a) : back ? Math.PI / 2 - a : a - Math.PI / 2
  return out
}
/** Whether a car at (x, d into the section) can be seen from the eye at x = 0, eye metres into the section: not behind the far houses. */
export function roadSeen(x: number, d: number, eye: number) {
  const line = -places.get('pavement').walls[0]
  if (x > line - 2.5) return true
  const cut = eye + ((d - eye) * line) / x
  return cut < mouth.line + 3 || cut > length - mouth.line - 3
}

const smooth = (t: number) => t * t * (3 - 2 * t)
/**
 * Places whose ends have a line of their own: the walkers' line there, and where it widens to the place's own line. Courtyard: the
 * gate passages, up to past the first bench. Concourse and arcade: their
 * stairs. Pavement (left): wide on
 * the footway across the road's end, where the lanes are still as wide as the neighbour's, then inside the bollards.
 */
const ends: Record<string, { walk: number; from: number; over: number }> = {
  courtyard: { walk: 3.35, from: 7.5, over: 8 },
  concourse: { walk: 4, from: 8.3, over: 4.2 },
  arcade: { walk: 3.1, from: 8, over: 3 },
  pavement: { walk: 4.2, from: 0, over: mouth.centre - mouth.half },
}
/** Metres over which a line leaves a joint: on a street or turn before the first parked car, else ten. */
const settle = (id: string) => (id === 'street' || id === 'turn' ? 3.6 : 10)
/** A place's own walking line on side k (0 left) at l metres into its section. */
function own(id: string, k: number, l: number) {
  const w = places.get(id).walk[k],
    end = ends[id]
  if (!end || (k && id === 'pavement')) return w
  const t = Math.min(1, Math.max(0, (Math.min(l, length - l) - end.from) / end.over))
  return end.walk + (w - end.walk) * smooth(t)
}
/**
 * Distance of the walkers' line from the path centre on `side` at distance d. At a joint it is the narrower of the two
 * lines, and the wider place alone bends its line to meet it, so nobody crosses a wall.
 */
export function walkAt(route: Route, d: number, side: number) {
  const i = Math.max(0, Math.floor(d / length)),
    l = d - i * length,
    k = side < 0 ? 0 : 1,
    id = route.typeAt(i).id,
    w = own(id, k, l),
    into = settle(id)
  if (i > 0 && l < into) {
    const joint = Math.min(w, own(route.typeAt(i - 1).id, k, length))
    return joint + (w - joint) * smooth(Math.max(0, l) / into)
  }
  if (l > length - 9.5) {
    const joint = Math.min(w, own(route.typeAt(i + 1).id, k, 0))
    return joint + (w - joint) * smooth((length - l) / 9.5)
  }
  return w
}
/** Joggers keep outside the walkers where the footway is wide enough (street types), else they share the line. */
export const jogOffset = (walk: number) => Math.max(0, Math.min(0.7, (walk - 5.9) * 0.7))

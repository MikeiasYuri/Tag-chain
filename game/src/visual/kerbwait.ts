// Passers-by look before they cross a side road (view only): who meets a car on the way waits at the kerb, crosses briskly
// and has caught up with their own pace a few metres on. A pure function of time, like the walk itself, so a recording
// and a jump in time show the same people in the same places.

/** Half-length of a car plus a person and a step to spare, across the path; half-width and a step, along it. */
export const clearance = { x: 2.9, d: 1.35 }
/** Longest wait, seconds. Someone who finds no gap within it takes the best there was. */
export const longest = 7
/** Seconds between the start times tried, and between the looks at a car's lane. */
const step = 0.1
const look = 0.1

/** A side road: kerb to kerb around d, the lanes cars drive in, and whether a car is at x in lane k at a time (seconds). */
export type SideRoad = { d: number; half: number; lanes: readonly number[]; busy(k: number, x: number, time: number): boolean }

/** Seconds someone who reaches the kerb at `time` waits for before crossing at x in direction `dir` (1 or -1), see `held`. */
export function waitFor(road: SideRoad, x: number, dir: number, time: number, speed: number, pace: number) {
  const kerb = road.d - dir * road.half
  let best = 0,
    fewest = Infinity
  for (let wait = 0; wait <= longest + 1e-6; wait += step) {
    let met = 0
    for (let k = 0; k < road.lanes.length && met < fewest; k++) {
      const middle = (road.lanes[k] - kerb) * dir
      // When they come into the lane and leave it: at the road pace after the wait, never ahead of their own walk (`held`).
      const from = Math.max(0, middle - clearance.d),
        to = middle + clearance.d,
        until = Math.max(to / speed, wait + to / pace)
      for (let t = Math.max(from / speed, wait + from / pace); t <= until; t += look) if (road.busy(k, x, time + t)) met++
    }
    if (!met) return wait
    if (met < fewest) {
      fewest = met
      best = wait
    }
  }
  return best
}

/** The last result per walker: a crossing is worked out once, on the way to its kerb. */
export type Memory = { road: number; at: number; wait: number }
export const memory = (): Memory => ({ road: NaN, at: NaN, wait: 0 })

/**
 * Where a walker who would be at `d` now is on account of one road: at or behind d in the walking direction. `speed` is the
 * walking speed, `pace` the one on the road and until they have caught up.
 */
export function held(road: SideRoad, m: Memory, x: number, d: number, dir: number, time: number, speed: number, pace: number) {
  const kerb = road.d - dir * road.half
  const past = (d - kerb) * dir
  // Not there yet, or so far on that the longest wait is made up.
  if (past < 0 || past > (longest * speed * pace) / (pace - speed) + 0.01) return d
  const at = time - past / speed
  if (m.road !== road.d || Math.abs(m.at - at) > 0.02) {
    m.road = road.d
    m.at = at
    m.wait = waitFor(road, x, dir, at, speed, pace)
  }
  // Nothing coming: they keep their own pace unless they had to wait.
  if (!m.wait) return d
  const gone = Math.max(0, time - at - m.wait) * pace
  return gone >= past ? d : kerb + dir * gone
}

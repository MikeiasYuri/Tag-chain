// Passers-by at a side road wait for its cars (view only, visual/kerbwait.ts).
import { expect, it } from 'vitest'
import { clearance, held, longest, memory, waitFor, type SideRoad } from '../src/visual/kerbwait'
import * as T from 'three'
import { crowd, crowdProbe } from '../src/crowd'
import { frame } from '../src/path'
import { Route, length } from '../src/routes'

/** One lane in the middle of the road; a car every 3.5 s, 5 m/s, at x = 0 at 0, 3.5, 7 ... */
const road = (every = 3.5): SideRoad => ({
  d: 100,
  half: 4.4,
  lanes: [100],
  busy: (_k, x, t) => {
    const s = ((((t + every / 2) % every) + every) % every) - every / 2
    return Math.abs(s * 11 - x) < clearance.x
  },
})
const speed = 1.08, pace = 1.98

it('nobody is in the lane when a car passes, from either side and at any time of arrival', () => {
  const r = road()
  let waited = 0, ahead = 0, back = 0, jumps = 0, hit = 0
  for (const dir of [1, -1])
    for (let start = 0; start < 7; start += 0.13) {
      const m = memory()
      let before = NaN
      for (let t = 0; t < 30; t += 1 / 60) {
        const due = 100 - dir * 12 + dir * speed * t
        const d = held(r, m, 0, due, dir, start + t, speed, pace)
        // Never ahead of their pace, never backwards, never a jump.
        if ((due - d) * dir < -1e-9) ahead++
        if (before === before) {
          if ((d - before) * dir < -1e-6) back++
          if (Math.abs(d - before) > pace / 60 + 1e-6) jumps++
        }
        before = d
        if (Math.abs(d - 100) < clearance.d - 0.25 && r.busy(0, 0, start + t)) hit++
      }
      expect(before).toBeCloseTo(100 - dir * 12 + dir * speed * (30 - 1 / 60), 1)
      if (m.wait) waited++
    }
  expect({ ahead, back, jumps, hit }).toEqual({ ahead: 0, back: 0, jumps: 0, hit: 0 })
  expect(waited).toBeGreaterThan(20)
})
it('an empty road stops nobody, and a road without gaps does not hold them for ever', () => {
  expect(waitFor({ ...road(), busy: () => false }, 0, 1, 5, speed, pace)).toBe(0)
  expect(waitFor({ ...road(), busy: () => true }, 0, 1, 5, speed, pace)).toBeLessThanOrEqual(longest)
})
it('a jump in time gives the same place as playing up to it', () => {
  const r = road(), m = memory()
  let played = 0
  for (let t = 0; t <= 9; t += 1 / 60) played = held(r, m, 0, 94 + speed * t, 1, 20 + t, speed, pace)
  const t = Math.floor(9 * 60) / 60
  expect(held(r, memory(), 0, 94 + speed * t, 1, 20 + t, speed, pace)).toBeCloseTo(played, 1)
})
it('on real routes passers-by and joggers keep out of the cars of a cross road', () => {
  let crossings = 0, met = 0
  for (const seed of [101, 202, 303, 7])
    for (const set of ['city-5', 'city-8']) {
      const route = new Route(seed, set)
      const cars: { x: number; z: number; yaw: number }[] = [], people: { x: number; d: number }[] = []
      const fleet = { begin() {}, van() {}, end() {}, room: () => 16, car(at: { x: number; z: number; yaw: number }, _y: number, yaw: number, _t: number, _s: number, _k: number, role?: string) { if (role === 'blocks') cars.push({ x: at.x, z: at.z, yaw: at.yaw + yaw }) } }
      const draw = crowd(new T.Scene(), route, true, undefined, undefined, undefined, 'medium')
      crowdProbe.on = (s, _how, x, d) => { if (Math.abs(s - route.seed) <= 17) people.push({ x, d }) }
      for (let i = 2; i < 40; i++) {
        route.focus(i * length)
        const at = route.at(i).items.find((a) => a.traffic !== undefined || a.flow)
        if (!at) continue
        crossings++
        for (let tick = 0; tick < 1500; tick += 5) {
          // Standing just before the road is the longest look at it.
          const z = at.z - 15
          cars.length = people.length = 0
          const path = frame(route, z), eye = path(0, z - 5.7)
          draw(z, 0, tick + i * 577, eye, fleet)
          for (const p of people) {
            const w = path(p.x, p.d)
            for (const car of cars) {
              const dx = w.x - car.x, dz = w.z - car.z, along = dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw), across = dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw)
              if (Math.abs(along) < 2.2 && Math.abs(across) < 0.9) met++
            }
          }
        }
      }
      crowdProbe.on = null
    }
  expect(crossings).toBeGreaterThan(20)
  // 705 before they waited. What is left is dense two-way traffic without a gap long enough for a person.
  expect(met).toBeLessThan(10)
}, 20000)

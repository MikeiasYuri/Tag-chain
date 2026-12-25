// City-14 and its daily run city-15 (docs/first-seconds/README.md), both frozen: a gentler first 20 seconds, cash by the parked cars of the courtyards, and the
// daily run on the same rules (city-15).
import { expect, it } from 'vitest'
import { autopilot, steer } from '../src/bot'
import { config as c } from '../src/config'
import { playback } from '../src/playback'
import { create, dailyOpponent, LocalRecordingStore } from '../src/recordings'
import { current, dailySet, edge14, extras14, length, opening14, Route, sets, stages14 } from '../src/routes'
import { actor, advance, blocks, initial, step } from '../src/simulation'
import type { Action, Role } from '../src/types'

const isCar = (a: { obstacle: { id: string }; vehicle?: boolean }) => a.obstacle.id === 'car' && !a.vehicle
/** Seconds that a runner who never touches the screen lasts against the autopilot chaser. */
function idle(seed: number, set: string) {
  const route = new Route(seed, set)
  let s = initial()
  while (!s.result && s.tick < 60 * c.hz) s = step(s, route, { runner: [], chaser: autopilot(s, 'chaser', route) }).state
  return s.tick / c.hz
}

it('city-14 is city-13 with the opening and its own tune, city-15 the same data under its own name; no other set has an opening', () => {
  const { id: _a, edge, stages, extras, opening, ...now } = sets.get('city-14')
  const { id: _b, edge: _c, stages: _d, extras: _e, ...old } = sets.get('city-13')
  expect(now).toEqual(old)
  expect([edge, stages, extras, opening]).toEqual([edge14, stages14, extras14, opening14])
  expect({ ...sets.get('city-15'), id: 'city-14' }).toEqual(sets.get('city-14'))
  for (const s of sets.all()) expect(!!s.opening, s.id).toBe(['city-14', 'city-15'].includes(s.id))
})

it('a runner who does nothing lasts 20 seconds on every one of 200 routes; on city-13 half are caught before that', () => {
  const seeds = Array.from({ length: 200 }, (_, i) => i + 1)
  expect(Math.min(...seeds.map((s) => idle(s, 'city-14')))).toBeGreaterThan(20)
  expect(seeds.filter((s) => idle(s, 'city-13') < 20).length).toBeGreaterThan(80)
}, 60000)

it('the opening has one row to dodge, then at most two, and a hit costs half until its last tick, for both roles', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const route = new Route(seed, 'city-14')
    // A parked car and the officer behind it are one row.
    const rows = [0, 1].map((i) => route.at(i).items.filter((a) => blocks(a, 'runner', 9) && a.obstacle.kind !== 'cash'))
    expect(rows[0].length).toBeLessThanOrEqual(1)
    expect(rows[1].filter((a, k) => !k || a.z - rows[1][k - 1].z > 4).length).toBeLessThanOrEqual(2)
  }
  const route = new Route(1, 'city-14')
  let i = 2
  let car = undefined as ReturnType<Route['at']>['items'][number] | undefined
  for (; !car; i++) {
    route.focus(i * length)
    car = route.at(i).items.find(isCar)
  }
  for (const role of ['runner', 'chaser'] as const)
    for (const [tick, back] of [[opening14.ticks, 1.5], [opening14.ticks + 1, c.penalty]]) {
      const a = Object.assign(actor(car.z - 0.05), { lane: car.lane, lastZ: car.z - 0.06 }),
        free = Object.assign(actor(car.z - 0.05), { lane: -car.lane, lastZ: car.z - 0.06 })
      advance(a, role, [], route, () => {}, tick)
      advance(free, role, [], route, () => {}, tick)
      expect(a.hit).toBe(c.hitTicks)
      expect(free.z - a.z).toBeCloseTo(back, 8)
    }
})

it('cash lies before and after a parked car in its side lane, with the middle lane and the stretch free of anyone else', () => {
  const { yard } = extras14
  let cars = 0,
    paid = 0
  for (let seed = 1; seed <= 40; seed++) {
    const route = new Route(seed, 'city-14')
    for (let i = 0; i < 100; i++) {
      route.focus(i * length)
      const s = route.at(i)
      const loose = s.items.filter((a) => a.share !== undefined && a.trail === undefined)
      if (s.type.id !== 'courtyard') {
        expect(loose).toEqual([])
        continue
      }
      expect(s.items.some((a) => a.trail !== undefined)).toBe(false)
      const own = s.items.filter(isCar)
      cars += own.length
      let here = 0
      for (const car of own) {
        const near = s.items.filter((a) => a !== car && Math.abs(a.z - car.z) < yard!.gap + 3)
        const cash = near.filter((a) => a.share !== undefined)
        if (!cash.length) continue
        here += cash.length
        expect(car.lane).not.toBe(0)
        expect(near).toEqual(cash)
        expect(cash.map((a) => [a.lane, +(a.z - car.z).toFixed(6)])).toEqual([[car.lane, -7], [car.lane, 7]])
      }
      expect(here).toBe(loose.length)
      paid += here / 2
    }
  }
  expect(paid / cars).toBeGreaterThan(0.45)
  expect(paid / cars).toBeLessThan(0.75)
  for (const v of sets.get('city-14').dash!.values) expect(Number.isInteger(v * yard!.share)).toBe(true)
})

it('both choices at the car are playable: the middle passes untouched, the side lane pays twice for two dodges', () => {
  let tried = 0
  for (let seed = 1; tried < 20; seed++) {
    const route = new Route(seed, 'city-14')
    for (let i = 2; i < 60; i++) {
      route.focus(i * length)
      const car = route.at(i).items.find((a) => isCar(a) && route.at(i).items.some((b) => b.share && Math.abs(b.z - a.z) < 8))
      if (!car) continue
      tried++
      for (const greedy of [false, true]) {
        const a = Object.assign(actor(car.z - 11.5), { lane: 0, lastZ: car.z - 11.6 })
        for (let t = 5000; a.z < car.z + 9; t++) advance(a, 'runner', greedy ? steer(a, 'runner', route, t) : [], route, () => {}, t)
        expect([a.hit, a.wallet > 0]).toEqual([0, greedy])
        if (greedy) expect(a.wallet).toBeGreaterThanOrEqual(80)
      }
    }
  }
})

it('a saved daily run is kept but not matched as an opponent of a normal run', async () => {
  const data = new Map<string, string>()
  const store = new LocalRecordingStore({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) })
  const r = Object.assign(create('runner', dailyOpponent('chaser', 123456)), { durationTicks: 600 })
  expect(r.setId).toBe(dailySet)
  await store.save(r)
  expect(await store.list()).toContainEqual(r)
  expect((await store.pickOpponent('chaser', c.rating)).setId).toBe(current)
})

it('runs on city-14 replay to the tick', () => {
  let h = 0x811c9dc5
  for (let seed = 1; seed <= 6; seed++) {
    const route = new Route(seed, 'city-14')
    const inputs: Record<Role, [number, Action][]> = { runner: [], chaser: [] }
    let s = initial(c.bribe, 0)
    while (!s.result) {
      const pressed = { runner: autopilot(s, 'runner', route), chaser: autopilot(s, 'chaser', route) }
      for (const role of ['runner', 'chaser'] as const) for (const a of pressed[role]) inputs[role].push([s.tick, a])
      s = step(s, route, pressed).state
    }
    const [runner, chaser] = (['runner', 'chaser'] as const).map((role) =>
      Object.assign(create(role, undefined, seed), { setId: 'city-14', startWallet: role === 'runner' ? c.bribe : 0, durationTicks: s.tick, inputs: inputs[role], result: s.result }),
    )
    expect(playback(runner, chaser)).toEqual(s)
    const text = JSON.stringify([s, inputs])
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  }
  // Frozen once released: a change here means saved runs and duel links no longer replay.
  expect((h >>> 0).toString(16)).toBe('71f5a063')
}, 60000)

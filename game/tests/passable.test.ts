import * as fc from 'fast-check'
import { expect, it } from 'vitest'
import { capTicks, config as c } from '../src/config'
import { chaseTick, current, dailySet, length, Route, sets } from '../src/routes'
import { actor, advance, initial, step } from '../src/simulation'
import type { Action, Role } from '../src/types'

/**
 * Generated checks of the current rules (docs/generated-checks/README.md). The cases are the same on every run, so a
 * failure is never a matter of luck. PASSABLE_SEED=<number> and PASSABLE_RUNS=<number> look at other cases.
 */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
const options = (runs: number) => ({ seed: Number(env.PASSABLE_SEED ?? 1), numRuns: Number(env.PASSABLE_RUNS ?? runs) })

/** Ticks between two lane changes of the player looked for: 0.2 s, a quick thumb and not a machine's 1 tick. */
const rest = 12
const lanes = [-1, 0, 1]

/** Tick at which a role that never got hit reaches z. */
const nominal = (role: Role, z: number) =>
  role === 'runner' ? Math.round(((z - c.lead) * c.hz) / c.speed.runner) : chaseTick(sets.get(current).edge!, z)

/**
 * Follows every way through a stretch of road at once, from any lane, and returns the z where the last one ends in a
 * hit, or null when at least one gets through. Without a hit the lane does not change how far an actor moves, so per
 * lane only the earliest tick of the next possible lane change matters. The game's own `advance` decides what hits.
 * At a fork the lane decides which alley comes next, so each way is walked on its own: `short` picks it at every fork.
 */
function blockedAt(route: Route, role: Role, from: number, tick: number, ticks: number, pressure: number, short: boolean) {
  let ready = [0, 0, 0]
  let z = from,
    lastZ = from - 1e-6
  for (const end = tick + ticks; tick < end; tick++) {
    const next = lanes.map((_, i) => {
      let at = ready[i]
      for (const j of [i - 1, i + 1]) if (ready[j] <= tick) at = Math.min(at, tick + rest)
      return at
    })
    let moved = from
    const fork = route.forkAt(z) ? (short ? 1 : -1) * route.shortcut(z) : 0
    for (const [i, lane] of lanes.entries()) {
      const a = { ...actor(z), lane, lastZ, fork }
      advance(a, role, [], route, () => {}, tick, pressure)
      if (a.hit) next[i] = Infinity
      else moved = a.z
      // Nothing was passed on this tick: the other lanes move alike.
      if (a.lastZ === lastZ) break
      if (i === 2) lastZ = a.lastZ
    }
    if (next.every((at) => at === Infinity)) return z
    z = moved
    ready = next
  }
  return null
}

const seeds = fc.integer({ min: 0, max: 0xffffffff })
const roles = fc.constantFrom<Role>('runner', 'chaser')
const ways = fc.boolean()

it('a whole run on the current set can be played without a hit, by either role', () => {
  fc.assert(
    fc.property(seeds, roles, ways, (seed, role, short) => {
      expect(blockedAt(new Route(seed, current), role, role === 'runner' ? c.lead : 0, 1, capTicks, 0, short)).toBe(null)
    }),
    options(12),
  )
}, 60000)

it('every stretch has a way through, also for a player who is early after sprints or late after hits', () => {
  fc.assert(
    fc.property(
      fc.record({
        seed: seeds,
        role: roles,
        short: ways,
        set: fc.constantFrom(current, dailySet),
        section: fc.integer({ min: 0, max: 175 }),
        late: fc.integer({ min: -300, max: 1200 }),
        pressure: fc.constantFrom(0, sets.get(current).pressure!.cap),
      }),
      ({ seed, role, short, set, section, late, pressure }) => {
        const z = Math.max(section * length, role === 'runner' ? c.lead : 0)
        const tick = Math.max(1, nominal(role, z) + late)
        expect(blockedAt(new Route(seed, set), role, z, tick, 40 * c.hz, pressure, short)).toBe(null)
      },
    ),
    options(1000),
  )
}, 60000)

it('finds a row that covers all three lanes', () => {
  const route = new Route(1, current)
  const ahead = route.ahead.bind(route)
  let wall = 0
  route.ahead = (z, consumed, on) => {
    const item = ahead(z, consumed, on)
    if (!item || item.z < 500 || item.obstacle.kind === 'cash' || item.obstacle.kind === 'power') return item
    wall ||= item.z
    return item.z === wall ? { z: item.z, lane: -1, wide: 3, fork: item.fork, obstacle: item.obstacle, against: 'runner' } : item
  }
  const at = blockedAt(route, 'runner', c.lead, 1, 120 * c.hz, 0, true)
  expect(wall - at!).toBeGreaterThanOrEqual(0)
  expect(wall - at!).toBeLessThan(0.2)
})

it('any input keeps the state sound, and the same input gives the same run', () => {
  const press = fc.array(fc.constantFrom<Action>('L', 'R', 'S'), { maxLength: 2 })
  const presses = fc.array(fc.record({ wait: fc.integer({ min: 0, max: 90 }), runner: press, chaser: press }), { minLength: 20, maxLength: 80 })
  fc.assert(
    fc.property(seeds, fc.integer({ min: 0, max: 3000 }), presses, (seed, wallet, inputs) => {
      const law = sets.get(current).dash!
      const run = () => {
        const route = new Route(seed, current)
        let state = initial(wallet, 0)
        for (const { wait, runner, chaser } of inputs)
          for (let k = 0; k <= wait && !state.result; k++) {
            const before = JSON.stringify(state)
            const next = step(state, route, k ? { runner: [], chaser: [] } : { runner, chaser }).state
            expect(JSON.stringify(state)).toBe(before)
            state = next
            for (const a of [state.runner, state.chaser]) {
              if (!lanes.includes(a.lane)) throw Error('lane ' + a.lane)
              if (!Number.isFinite(a.z)) throw Error('z ' + a.z)
              if (!Number.isInteger(a.wallet) || a.wallet < 0) throw Error('wallet ' + a.wallet)
              if (!(a.dashE! >= 0 && a.dashE! <= law.max)) throw Error('energy ' + a.dashE)
            }
            if (state.chaser.wallet !== state.chaser.taken) throw Error('the chaser holds cash nobody paid')
          }
        return state
      }
      expect(run()).toEqual(run())
    }),
    options(60),
  )
}, 60000)

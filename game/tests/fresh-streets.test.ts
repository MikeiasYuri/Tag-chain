// A new street for every run, an equal daily run, one next goal and lit officers (docs/fresh-streets/README.md).
import { expect, it } from 'vitest'
import { create, drawSeed, LocalRecordingStore, scriptedWallet, validate } from '../src/recordings'
import { encode } from '../src/wire'
import { capTicks, config as c } from '../src/config'
import { dailyWallet } from '../src/daily'
import { nextGoal } from '../src/goals'
import { strings } from '../src/strings'
import { threat, threatLight } from '../src/visual/threat'
import { current, dailySet } from '../src/routes'
import type { Role } from '../src/types'

const memory = () => {
  const kept = new Map<string, string>()
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }
}
/** A seeded draw, so the test does not depend on chance. */
const draw = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** Finished runs in these roles; the page is reloaded before each when `reload`. */
async function play(roles: Role[], reload: boolean) {
  const storage = memory(),
    random = draw()
  let store = new LocalRecordingStore(storage, random)
  const seeds: number[] = []
  for (const role of roles) {
    if (reload) store = new LocalRecordingStore(storage, random)
    const other = await store.pickOpponent(role, c.rating)
    expect(other).toMatchObject({ role: role === 'runner' ? 'chaser' : 'runner', setId: current })
    seeds.push(other.seed)
    await store.save(Object.assign(create(role, other), { durationTicks: 600, result: 'chaser' }))
  }
  return seeds
}
it('one role alone never gets the same street twice, with or without a reload', async () => {
  for (const role of ['runner', 'chaser'] as Role[])
    for (const reload of [false, true]) {
      const seeds = await play(Array(8).fill(role), reload)
      expect(new Set(seeds).size).toBe(8)
    }
}, 60000)
it('changing roles answers each own run once and then moves on', async () => {
  const seeds = await play(Array.from({ length: 14 }, (_, i) => (i % 2 ? 'chaser' : 'runner')), true)
  for (let i = 0; i < 14; i += 2) expect(seeds[i + 1]).toBe(seeds[i])
  expect(new Set(seeds).size).toBe(7)
}, 60000)
it('moves on even when nothing can be stored', async () => {
  const store = new LocalRecordingStore({ getItem: () => null, setItem: () => { throw new Error('full') } }, draw())
  const seeds = []
  for (let i = 0; i < 5; i++) seeds.push((await store.pickOpponent('runner', c.rating)).seed)
  expect(new Set(seeds).size).toBe(5)
})
it('a drawn street has a valid scripted opponent within the cap, and a seed that a challenge link carries', async () => {
  for (const x of [0, 0.5, 0.999999999]) {
    const seed = drawSeed(() => x)
    expect(seed).toBeGreaterThanOrEqual(1000)
    expect(seed).toBeLessThanOrEqual(999999)
  }
  for (const role of ['runner', 'chaser'] as Role[]) {
    const store = new LocalRecordingStore(memory(), () => 0.999999)
    let other = await store.pickOpponent(role, c.rating)
    while (other.seed < 1000) other = await store.pickOpponent(role, c.rating)
    expect(other.durationTicks).toBeLessThanOrEqual(capTicks)
    expect(validate(JSON.parse(JSON.stringify(encode(other))))).toEqual(other)
  }
})
it('the daily run starts with the first bribe, like the runner it is played against', () => {
  expect(dailyWallet).toBe(c.bribe)
  expect(dailyWallet).toBe(scriptedWallet)
  expect(dailySet).not.toBe(current)
})
it('names one next goal: the bribe when it was close, the best when it stands, else a round distance', () => {
  expect(nextGoal(800, 900, false, 150)).toEqual({ kind: 'cash', n: 150 })
  expect(nextGoal(816.7, 900, false, 1000)).toEqual({ kind: 'best', n: 84 })
  expect(nextGoal(116, 116, true, 1000)).toEqual({ kind: 'mark', n: 250 })
  expect(nextGoal(250, 250, true)).toEqual({ kind: 'mark', n: 500 })
  expect(nextGoal(4100, 4100, false)).toEqual({ kind: 'mark', n: 4500 })
  expect(nextGoal(5200, 5200, true, -500)).toEqual({ kind: 'mark', n: 6000 })
  for (const lang of ['uk', 'en'] as const) for (const text of Object.values(strings[lang].goals)) expect(text).toContain('{n}')
})
it('lights those who block more in the dark, and not at all in the comic style', () => {
  threatLight(0)
  const day = threat.rim.value.r
  expect(day).toBeGreaterThan(0)
  expect(threat.far).toBe(1)
  threatLight(1)
  expect(threat.rim.value.r).toBeGreaterThan(day)
  expect(threat.far).toBeGreaterThan(1)
  threatLight(1, false)
  expect([threat.rim.value.r, threat.fill.value.x, threat.fill.value.y, threat.far]).toEqual([0, 0, 0, 1])
})

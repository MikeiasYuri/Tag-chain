// Challenge duels: a run packed into a link, read back as an untrusted value, replayed and raced.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { steer, autopilot } from '../src/bot'
import { goalUrl, linkMax, plausible, readChallenge, verdict, type Goal } from '../src/challenge'
import { duelVersion, metresOf, open, pack64, pursuit, pursuitRoom, runLink, standing, trace, unpack64, type Standing, type Track } from '../src/duel'
import { create, dailyOpponent, opponent as follow, scriptedRecordings, versionFor } from '../src/recordings'
import { Route } from '../src/routes'
import { actor, initial, step } from '../src/simulation'
import { strings } from '../src/strings'
import type { Action, Role, RunRecording } from '../src/types'
import { endOf, faint, readTrack, solid, visibility } from '../src/visual/rival'

const now = () => Promise.resolve()
/** Play a whole run as main.ts does: the local role by a bot that also presses at random-looking ticks. */
function play(role: Role, against: RunRecording, wallet = 0, clumsy = 0, stop = Infinity) {
  const mine = create(role, against)
  mine.startWallet = wallet
  const items = new Route(against.seed, against.setId!)
  const other = follow(against, items)
  const pair = role === 'runner' ? [mine, against] : [against, mine]
  let state = initial(pair[0].startWallet, pair[1].startWallet)
  const z: number[] = [state[role].z]
  while (!state.result) {
    let actions: Action[] = role === 'runner' ? steer(state.runner, role, items, state.tick + 1) : autopilot(state, role, items)
    if (clumsy && state.tick % clumsy === 7) actions = [...actions, state.tick % 2 ? 'L' : 'R']
    if (state.tick > stop) actions = []
    for (const action of actions) mine.inputs.push([state.tick, action])
    const o = other(state)
    state = step(state, items, role === 'runner' ? { runner: actions, chaser: o } : { runner: o, chaser: actions }, role).state
    z.push(state[role].z)
  }
  mine.durationTicks = state.tick
  mine.result = state.result
  return { mine, against, metres: metresOf(role, state[role].z), z }
}
const pilot = (role: Role, seed: number, set = 'city-8', wallet = 0) =>
  Object.assign(create(role, undefined, seed), { setId: set, v: versionFor(set), startWallet: wallet })
const search = (url: string) => url.slice(url.indexOf('?'))
const quiet = () => vi.spyOn(console, 'warn').mockImplementation(() => {})
afterEach(() => vi.restoreAllMocks())

const short = play('runner', pilot('chaser', 777), 500, 90, 2500)
const hunt = play('chaser', pilot('runner', 4242, 'city-8', 1000), 0, 200)

describe('duel links', () => {
  it('round-trips a run and its opponent through the address, on every kind of opponent', () => {
    const scripted = scriptedRecordings()
    const runs = [
      short,
      hunt,
      play('runner', scripted[0], 0, 90, 1500), // a scripted seed, which a seed-only link refuses
      play('chaser', scripted[1], 0, 150), // a recorded runner
      play('runner', dailyOpponent('chaser', 123456), 2000, 60, 2000), // the daily set, rules 9
      play('runner', { ...hunt.mine }, 0, 120, 2500), // a chaser recorded by a player
    ]
    for (const { mine, against, metres } of runs) {
      const { url, kind } = runLink(mine, against, metres, 'https://example.org/game/?debug#x')
      expect(kind).toBe('recording')
      expect(url.length).toBeLessThanOrEqual(linkMax)
      expect(url).toMatch(/^https:\/\/example\.org\/game\/\?challenge=\d+&role=(runner|chaser)&goal=[\d.]+&run=[A-Za-z0-9_-]+$/)
      const link = readChallenge(search(url))
      if (!link || link === 'bad') throw Error('link')
      const duel = open(link)!
      expect(duel.goal).toEqual({ metres: Math.floor(metres), ticks: mine.durationTicks, wallet: mine.startWallet, set: Number(mine.setId!.slice(5)) })
      expect(duel.mine).toMatchObject({ seed: mine.seed, setId: mine.setId, role: mine.role, v: mine.v, inputs: mine.inputs, result: mine.result })
      expect(duel.other).toMatchObject({ role: against.role, seed: mine.seed, startWallet: against.startWallet })
    }
  })

  it('replays the challenger exactly, tick by tick, in both roles', async () => {
    for (const run of [short, hunt, play('runner', dailyOpponent('chaser', 123456), 2000, 60, 2000), play('chaser', scriptedRecordings()[1], 0, 150)]) {
      const duel = open(readChallenge(runLink(run.mine, run.against, run.metres).url) as never)!
      const track = (await trace(duel, now))!
      expect(track.ticks).toBe(run.mine.durationTicks)
      expect(Array.from(track.z)).toEqual(run.z.map(Math.fround))
    }
  })

  it('carries no text, names or dates: only the documented fields', () => {
    const { url } = runLink(short.mine, short.against, short.metres)
    expect([...new URLSearchParams(search(url)).keys()]).toEqual(['challenge', 'role', 'goal', 'run'])
  })

  it('drops the opponent, then the recording, then the target as the room shrinks', () => {
    const against = play('chaser', pilot('runner', 99, 'city-8', 20000), 0, 25).mine
    const run = play('runner', against, 0, 90, 2500)
    const full = runLink(run.mine, against, run.metres, '', 1e6)
    const cuts = [full.url.length - 1, 400, 90, 30, 10].map((max) => ({ max, ...runLink(run.mine, against, run.metres, '', max) }))
    expect(against.durationTicks).toBeGreaterThan(run.mine.durationTicks)
    expect(full.kind).toBe('recording')
    expect(cuts[0].kind).toBe('recording')
    expect(cuts[0].url.length).toBeLessThan(full.url.length)
    // Cut at the run's end, the opponent still plays the same run.
    const cut = open(readChallenge(cuts[0].url) as never)!
    expect(cut.other.durationTicks).toBe(run.mine.durationTicks)
    expect(cuts[2].kind).toBe('goal')
    expect(cuts[3].kind).toBe('seed')
    for (const c of cuts.slice(0, 3)) expect(c.url.length).toBeLessThanOrEqual(c.max)
    const target = open(readChallenge(cuts[2].url) as never)!
    expect(target.mine).toBeUndefined()
    expect(target.goal.metres).toBe(Math.floor(run.metres))
  })

  it('falls back to the target for a very long, busy run', () => {
    const inputs: [number, Action][] = Array.from({ length: 5000 }, (_, i) => [i * 20, i % 2 ? 'L' : 'R'])
    const mine = { ...short.mine, durationTicks: 107000, inputs }
    const { url, kind } = runLink(mine, short.against, 19000, 'https://example.org/')
    expect(kind).toBe('goal')
    expect(url).toBe('https://example.org/?challenge=777&role=runner&goal=19000.107000.500.8')
  })

  it('shares only the seed, or nothing, for a run without distance', () => {
    expect(runLink(short.mine, short.against, 0)).toEqual({ url: '?challenge=777&role=runner', kind: 'seed' })
    expect(runLink({ ...short.mine, seed: 3 }, short.against, 0)).toEqual({ url: '', kind: 'none' })
  })
})

describe('untrusted links', () => {
  const link = search(runLink(short.mine, short.against, short.metres).url)
  const packed = new URLSearchParams(link).get('run')!

  it('survives a cut at every length: recording, then target, then seed, never a throw', () => {
    quiet()
    const seen = new Set<string>()
    for (let n = 0; n <= link.length; n++) {
      const read = readChallenge(link.slice(0, n))
      if (!read || read === 'bad') {
        seen.add(String(read))
        continue
      }
      const duel = open(read)
      if (!duel) {
        expect(read.goal === undefined || read.goal.set !== 8).toBe(true)
        seen.add('seed')
        continue
      }
      // Only the whole link may carry a recording.
      if (duel.mine) expect(n).toBe(link.length)
      seen.add(duel.mine ? 'recording' : 'goal')
    }
    expect([...seen].sort()).toEqual(['goal', 'null', 'recording', 'seed'])
  })

  it('rejects every single changed character of the payload', () => {
    for (let i = 0; i < packed.length - 1; i++) {
      const next = packed[i] === 'A' ? 'B' : 'A'
      expect(() => unpack64(packed.slice(0, i) + next + packed.slice(i + 1))).toThrow()
    }
  })

  it('rejects junk, wrong versions, foreign courses, long input and impossible values behind a valid checksum', () => {
    /** A payload with a correct checksum around any bytes. */
    const seal = (bytes: number[]) => {
      let h = 0x811c9dc5
      for (const b of bytes) h = Math.imul(h ^ b, 0x01000193) >>> 0
      return btoa(String.fromCharCode(...bytes, h >>> 24, (h >>> 16) & 255, (h >>> 8) & 255, h & 255)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    }
    // version, flags, set, course, seed, ticks (600), metres (100), wallets, input count, inputs.
    const good = [duelVersion, 2, 8, 2, 7, 0xd8, 4, 100, 0, 0, 1, 5]
    const swap = (i: number, ...v: number[]) => [...good.slice(0, i), ...v, ...good.slice(i + v.length)]
    expect(unpack64(seal(good))).toMatchObject({ metres: 100, mine: { seed: 7, durationTicks: 600, inputs: [[1, 'R']] } })
    const bad: [string, number[]][] = [
      ['version', swap(0, 9)],
      ['flags', swap(1, 64)],
      ['unknown set', swap(2, 77)],
      ['set before rules 5', swap(2, 1)],
      ['course', swap(3, 1)],
      ['seed 0', swap(4, 0)],
      ['metres nobody runs in the time', [...good.slice(0, 7), 0xff, 0x7f, 0, 0, 1, 5]],
      ['no metres', swap(7, 0)],
      ['inputs longer than the payload', swap(10, 50)],
      ['trailing bytes', [...good, 1]],
      ['endless number', [duelVersion, 2, 8, 2, 255, 255, 255, 255, 255, 255, 255, 255]],
      ['unfinished input', swap(11, 0x85)],
      ['input after the end', [...good.slice(0, 10), 2, 0xf1, 0x7f]],
    ]
    for (const [name, bytes] of bad) expect(() => unpack64(seal(bytes)), name).toThrow()
    for (const text of ['', 'A', 'AAAA', '****', 'A'.repeat(linkMax + 1), '%00', packed + 'A', packed + packed]) expect(() => unpack64(text)).toThrow()
  })

  it('reads the plain fields strictly', () => {
    const ok = '?challenge=777&role=runner&goal=100.600.0.8'
    expect(readChallenge(ok)).toEqual({ seed: 777, role: 'runner', goal: { metres: 100, ticks: 600, wallet: 0, set: 8 } })
    // A scripted seed is fine with a target.
    expect(readChallenge(ok.replace('777', '3'))).toMatchObject({ seed: 3 })
    // A bad target leaves the seed.
    for (const goal of ['', '100', '100.600.0', '0.600.0.8', '9999.600.0.8', '100.0.0.8', '100.999999.0.8', '-1.600.0.8', '1e2.600.0.8', '100.600.0.0', '100.600.0.8.1'])
      expect(readChallenge(`?challenge=777&role=runner&goal=${goal}`)).toEqual({ seed: 777, role: 'runner' })
    expect(readChallenge(ok + '&goal=200.900.0.8')).toEqual({ seed: 777, role: 'runner' })
    // Nothing usable left.
    for (const s of ['?goal=100.600.0.8', '?run=AAAA', '?challenge=3&role=runner&goal=x', '?challenge=1&challenge=2&role=runner&goal=100.600.0.8', '?challenge=0&role=runner&goal=100.600.0.8'])
      expect(readChallenge(s)).toBe('bad')
    // A recording that is no payload is dropped here already.
    for (const run of ['', 'a b', '<script>', 'A'.repeat(linkMax + 1)]) expect(readChallenge(ok + '&run=' + encodeURIComponent(run))).not.toHaveProperty('run')
    // Seed-only links and ordinary pages read as before.
    expect(readChallenge('?challenge=12345&role=chaser')).toEqual({ seed: 12345, role: 'chaser' })
    expect(readChallenge('?seed=12345')).toEqual({ seed: 12345, role: 'runner' })
    for (const s of ['', '?tier=lite', '?challenge=3']) expect(readChallenge(s)).toBeNull()
  })

  it('refuses a recording of another run and an unknown set', () => {
    quiet()
    const read = readChallenge(link) as Exclude<ReturnType<typeof readChallenge>, 'bad' | null>
    expect(open(read)!.mine).toBeDefined()
    expect(open({ ...read, seed: 778 })!.mine).toBeUndefined()
    expect(open({ ...read, role: 'chaser' })!.mine).toBeUndefined()
    expect(open({ ...read, run: undefined, goal: { ...read.goal!, set: 77 } })).toBeNull()
    expect(open({ seed: 5, role: 'runner' })).toBeNull()
  })

  it('does not race a recording that never ran the claimed distance', async () => {
    const forged = unpack64(pack64(short.mine, short.against, Math.floor(short.metres) + 40))
    const goal: Goal = { metres: forged.metres, ticks: forged.mine.durationTicks, wallet: 0, set: 8 }
    expect(await trace({ seed: 777, role: 'runner', goal, ...forged }, now)).toBeNull()
    const chase = unpack64(pack64({ ...hunt.mine, durationTicks: hunt.mine.durationTicks - 30, inputs: [] }, hunt.against, hunt.metres))
    expect(await trace({ seed: 4242, role: 'chaser', goal: { ...goal, metres: chase.metres }, ...chase }, now)).toBeNull()
  })
})

describe('live standing and outcome', () => {
  const goal: Goal = { metres: 100, ticks: 600, wallet: 0, set: 8 }
  const out: Standing = { gap: 0, left: 0, state: 'racing' }
  const track: Track = { ticks: 600, z: Float32Array.from({ length: 601 }, (_, t) => 6.5 + t / 6), body: new Int8Array(601 * 4) }

  it('compares with the recording at the same tick, then only with the target', () => {
    expect({ ...standing(goal, track, 'runner', 300, 53, out) }).toEqual({ gap: 3, left: 47, state: 'racing' })
    expect({ ...standing(goal, track, 'runner', 300, 47.2, out) }).toEqual({ gap: -3, left: 53, state: 'racing' })
    expect({ ...standing(goal, track, 'runner', 300, 50.2, out) }).toEqual({ gap: 0, left: 50, state: 'racing' })
    expect({ ...standing(goal, track, 'runner', 601, 99, out) }).toEqual({ gap: null, left: 1, state: 'racing' })
    expect({ ...standing(goal, track, 'runner', 700, 112.9, out) }).toEqual({ gap: null, left: -12, state: 'beaten' })
    expect(standing(goal, { ...track, z: track.z.map((z) => z - 6.5) }, 'chaser', 700, 112.9, out).state).toBe('late')
  })

  it('uses the average pace of the target without a recording', () => {
    expect({ ...standing(goal, null, 'runner', 300, 54, out) }).toEqual({ gap: 4, left: 46, state: 'racing' })
  })

  it('settles a duel: farther wins as the runner, a sooner catch wins as the chaser', () => {
    expect(verdict(goal, 'runner', 'chaser', 112.9)).toEqual({ outcome: 'win', margin: 12 })
    expect(verdict(goal, 'runner', 'chaser', 88)).toEqual({ outcome: 'loss', margin: -12 })
    expect(verdict(goal, 'runner', 'chaser', 100.9)).toEqual({ outcome: 'draw', margin: 0 })
    expect(verdict(goal, 'chaser', 'chaser', 88)).toEqual({ outcome: 'win', margin: 12 })
    expect(verdict(goal, 'chaser', 'chaser', 130)).toEqual({ outcome: 'loss', margin: -30 })
    expect(verdict(goal, 'chaser', 'runner', 50).outcome).toBe('draw')
  })

  it('knows which numbers a run can have', () => {
    expect(plausible(goal)).toBe(true)
    for (const over of [{ metres: 161.5 }, { metres: 200 }, { ticks: 108001 }, { wallet: -1 }, { wallet: 1e9 }, { set: 100 }]) expect(plausible({ ...goal, ...over })).toBe(false)
    expect(goalUrl(7, 'runner', goal, '', 'https://example.org/a?b#c')).toBe('https://example.org/a?challenge=7&role=runner&goal=100.600.0.8')
  })

  it('reads the street figure from the track and keeps it out of the way', () => {
    const body = new Int8Array(8).map((_, i) => i)
    const a = readTrack({ ticks: 1, z: Float32Array.of(1, 2), body }, 9, actor(0))
    // The lane's value also holds the alley of a fork: 4 is the right lane of the right alley.
    expect([a.z, a.lane, a.fork, a.lean, a.hit, a.knock]).toEqual([2, 1, 1, 5, 6, 7])
    expect(visibility(0.5, true)).toBe(faint)
    expect(visibility(0.5, false)).toBe(solid)
    expect(visibility(8, true)).toBe(solid)
    expect(visibility(-6, false)).toBe(0)
    expect(endOf('runner', 100)).toBe(106.5)
    expect(endOf('chaser', 100)).toBe(100)
  })
})

it('has every duel line in both languages, with the same placeholders', () => {
  expect(Object.keys(strings.uk)).toEqual(Object.keys(strings.en))
  for (const [key, text] of Object.entries(strings.en)) if (typeof text === 'string') expect(String(strings.uk[key as keyof typeof strings.uk]).includes('{n}'), key).toBe(text.includes('{n}'))
})

describe('links made by earlier versions', () => {
  // Copied from real runs on the first duel build, before the courtyard parking of city-10 and city-11. Frozen: these
  // links are in people's chats. A failure here means that old challenges no longer replay.
  const links = {
    'a runner on city-8': '?challenge=3&role=runner&goal=512.2829.0.8&run=AQIIAgONFoAEAAAVuAeRBpAGlQIF_AORBtgemAT5AZQG-jkbcQ',
    'a chaser on city-8 with a recorded runner':
      '?challenge=56&role=chaser&goal=2495.13758.0.8&run=AQcIAji-a78TAOgH9gHNDaQIkAqNBAVUBKUClAIRgAPpBtgB3QdNDATJBTAVBbABFPEG-AKlAwVQBPEG4APBEoUGjApV-AMsKQWMAaAEzQTEAdEBITQEZZADVWiRAwUgBPEIPRgEabwB3QeIA1kZ3AM0JQW4BQSBA1hxhQNY9QOYCVl0LKUEBeAXHMUS8AJZkQHkAgQJBAUEBQQFBAUEBQQFBAUEBQQFBYwNzQFAZMUDBTgE8QbMAVlQvQgFCARNpAMlyQGcCQTJBAWQDvUDNFXwAwS1BwU8BNUTBZQJ1ASxBzmgA1k0BIEGzQH0AwhRBVAImQNUhQHwAlmYAd0CBUwE1QGwIR_JDaQIkAqJBqgG6QZYgQ8F9AEU9QX0A80KgATBEoUG69lUzg',
  }
  for (const [name, link] of Object.entries(links))
    it(`replays ${name} to the metre`, async () => {
      const duel = open(readChallenge(link) as never)!
      expect(duel.mine).toBeDefined()
      expect(duel.other.setId).toBe('city-8')
      expect(await trace(duel, now)).not.toBeNull()
    })
})

describe('catch me: a friend chases the recording', () => {
  const read = (run: ReturnType<typeof play>) => open(readChallenge(runLink(run.mine, run.against, run.metres).url) as never)!
  it('turns a caught runner into the one to chase, with room past the metres of the catch', async () => {
    const duel = read(short)
    const chase = (await pursuit(duel, now))!
    expect(chase).toMatchObject({ role: 'chaser', seed: 777, fled: Math.floor(short.metres), other: { role: 'runner', inputs: short.mine.inputs, startWallet: 500 } })
    // The same chaser again catches at the same place, inside the room left for a player who is not a machine.
    const again = play('chaser', chase.other, chase.goal.wallet)
    expect(again.mine.durationTicks).toBe(short.mine.durationTicks)
    expect(chase.goal.metres).toBe(Math.ceil((again.metres * pursuitRoom.share + pursuitRoom.metres) / 10) * 10)
    expect(verdict(chase.goal, 'chaser', 'chaser', again.metres).outcome).toBe('win')
    expect(verdict(chase.goal, 'chaser', 'chaser', chase.goal.metres + 1).outcome).toBe('loss')
    expect(plausible(chase.goal)).toBe(true)
  })
  it('works against an opponent recorded by a player, and is a link itself afterwards', async () => {
    const run = play('runner', { ...hunt.mine }, 0, 120, 2500)
    const chase = (await pursuit(read(run), now))!
    const mine = play('chaser', chase.other, chase.goal.wallet, 150)
    expect(runLink(mine.mine, chase.other, mine.metres).kind).toBe('recording')
  })
  it('is not offered without a recording, for a chaser, or when the run does not replay as stated', async () => {
    const duel = read(short)
    expect(await pursuit({ ...duel, mine: undefined }, now)).toBeNull()
    expect(await pursuit(read(hunt), now)).toBeNull()
    expect(await pursuit({ ...duel, mine: { ...duel.mine!, result: 'runner' } }, now)).toBeNull()
    expect(await pursuit({ ...duel, goal: { ...duel.goal, metres: duel.goal.metres + 1 } }, now)).toBeNull()
    expect(await pursuit({ ...duel, mine: { ...duel.mine!, inputs: [] } }, now)).toBeNull()
  })
})

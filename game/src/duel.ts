// Challenge duels: a finished run packed into a link, read back as an untrusted value, and replayed so that the next
// player races it. Pure and view-free; a lazy chunk, loaded by a challenge link or while a run is played.
import { goalUrl, challengeUrl, linkMax, maxWallet, plausible, type Challenge, type Goal } from './challenge'
import { capTicks, config as c } from './config'
import { create, opponent as follow, reader, scriptedWallet, validate, versionFor } from './recordings'
import { Route, sets } from './routes'
import { actor, advance, initial, step, type Actor } from './simulation'
import { pack, unpackBytes } from './wire'
import { courseRevision } from './world'
import type { Role, RunRecording } from './types'

/** Payload layout version (the first byte). A reader skips versions it does not know. */
export const duelVersion = 1
const other = (role: Role): Role => (role === 'runner' ? 'chaser' : 'runner')
const setNumber = (id = '') => Number(/^city-([1-9][0-9]?)$/.exec(id)?.[1] ?? 0)
/** Metres run by an actor of this role at route distance z (the runner starts ahead). */
export const metresOf = (role: Role, z: number) => z - (role === 'runner' ? c.lead : 0)

/** FNV-1a over one-character bytes: finds a cut or mistyped link. It is not a signature. */
function checksum(bytes: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes.charCodeAt(i), 0x01000193) >>> 0
  return String.fromCharCode(h >>> 24, (h >>> 16) & 255, (h >>> 8) & 255, h & 255)
}
function varint(n: number) {
  let out = ''
  for (; n >= 128; n = Math.floor(n / 128)) out += String.fromCharCode((n % 128) + 128)
  return out + String.fromCharCode(n)
}

/** A duel's two sides: the challenger's recording and the opponent both players face. */
export interface Sides {
  mine: RunRecording
  other: RunRecording
}
/** Whether an opponent has no inputs of its own: the live autopilot drives it, so a link need not carry it. */
const live = (r: RunRecording) => r.durationTicks === 0 || (r.meta as { bot?: boolean }).bot === true

/** Pack a finished run (and its opponent's inputs, unless the autopilot played it) as base64url. */
export function pack64(mine: RunRecording, against: RunRecording, metres: number) {
  const recorded = !live(against)
  const a = pack(mine.inputs)
  let bytes = String.fromCharCode(duelVersion, (mine.role === 'chaser' ? 1 : 0) | (mine.result === 'chaser' ? 2 : 0) | (recorded ? 4 : 0))
  for (const n of [setNumber(mine.setId), courseRevision, mine.seed, mine.durationTicks, metres, mine.startWallet, against.startWallet, a.length]) bytes += varint(n)
  bytes += a
  if (recorded) {
    const b = pack(against.inputs)
    bytes += varint(against.durationTicks) + varint(b.length) + b
  }
  return btoa(bytes + checksum(bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
/** An opponent on this course that the autopilot plays from the first tick. */
function pilot(role: Role, seed: number, setId: string, wallet: number): RunRecording {
  return Object.assign(create(role, undefined, seed), { setId, v: versionFor(setId), startWallet: wallet })
}
/**
 * Unpack an untrusted payload. Throws on anything that is not a whole, known, valid pair of recordings; the caller
 * falls back to the link's plain numbers.
 */
export function unpack64(text: string): Sides & { metres: number } {
  if (text.length > linkMax || !/^[A-Za-z0-9_-]+$/.test(text)) throw Error('payload')
  const all = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = all.slice(0, -4)
  if (bytes.length < 10 || checksum(bytes) !== all.slice(-4)) throw Error('checksum')
  if (bytes.charCodeAt(0) !== duelVersion) throw Error('version')
  const flags = bytes.charCodeAt(1)
  if (flags > 7) throw Error('flags')
  let at = 2
  const number = (max: number) => {
    let n = 0,
      unit = 1
    for (;;) {
      if (at >= bytes.length || unit > 128 ** 4) throw Error('number')
      const b = bytes.charCodeAt(at++)
      n += (b & 127) * unit
      if (b < 128) break
      unit *= 128
    }
    if (n > max) throw Error('range')
    return n
  }
  const inputs = () => {
    const n = number(bytes.length - at)
    if (at + n > bytes.length) throw Error('length')
    return unpackBytes(bytes.slice(at, (at += n)))
  }
  const set = number(99),
    course = number(255),
    seed = number(999999),
    ticks = number(capTicks),
    metres = number(99999),
    wallet = number(maxWallet),
    otherWallet = number(maxWallet)
  const setId = 'city-' + set
  // Rules 5 is the first law under which an opponent plays on after its recording.
  if (course !== courseRevision || !sets.all().some((s) => s.id === setId && (s.rules ?? 1) >= 5)) throw Error('course')
  if (seed < 1 || !plausible({ metres, ticks, wallet, set })) throw Error('goal')
  const role: Role = flags & 1 ? 'chaser' : 'runner'
  const mine = pilot(role, seed, setId, wallet)
  Object.assign(mine, { durationTicks: ticks, inputs: inputs(), result: flags & 2 ? 'chaser' : 'runner' })
  const against = pilot(other(role), seed, setId, otherWallet)
  if (flags & 4) Object.assign(against, { durationTicks: number(capTicks), inputs: inputs() })
  if (at !== bytes.length) throw Error('trailing')
  for (const r of [mine, against]) if ((r.inputs.at(-1)?.[0] ?? -1) >= r.durationTicks && r.inputs.length) throw Error('late input')
  return { mine: validate(mine), other: validate(against), metres }
}

/** What a run's link carries: the recording, only the numbers to beat, only the seed, or nothing. */
export type LinkKind = 'recording' | 'goal' | 'seed' | 'none'
/**
 * The best challenge link that fits `max` characters. In order: the run with its whole opponent, with the opponent cut
 * at the run's end, for a runner without the opponent (a runner's path never depends on the chaser), the numbers to
 * beat, the seed.
 */
export function runLink(mine: RunRecording, against: RunRecording, metres: number, origin = '', max = linkMax): { url: string; kind: LinkKind } {
  const goal: Goal = { metres: Math.max(0, Math.floor(metres)), ticks: mine.durationTicks, wallet: mine.startWallet, set: setNumber(mine.setId) }
  const seedable = mine.seed >= 1 && mine.seed <= 999999 && Number.isSafeInteger(mine.seed)
  if (seedable && plausible(goal)) {
    const ticks = mine.durationTicks
    const tries = [against]
    if (!live(against)) {
      if (against.durationTicks > ticks) tries.push({ ...against, durationTicks: ticks, inputs: against.inputs.filter(([t]) => t < ticks) })
      if (mine.role === 'runner') tries.push({ ...against, durationTicks: 0, inputs: [] })
    }
    if (against.startWallet <= maxWallet)
      for (const side of tries) {
        const url = goalUrl(mine.seed, mine.role, goal, pack64(mine, side, goal.metres), origin)
        if (url.length <= max) return { url, kind: 'recording' }
      }
    const url = goalUrl(mine.seed, mine.role, goal, '', origin)
    if (url.length <= max) return { url, kind: 'goal' }
  }
  const url = challengeUrl(mine.seed, mine.role, origin)
  return { url, kind: url ? 'seed' : 'none' }
}

/** A challenge ready to play. Without `mine` only the numbers are raced. */
export interface Duel {
  seed: number
  role: Role
  goal: Goal
  /** The opponent the player meets: the one the challenger met, or the autopilot. */
  other: RunRecording
  mine?: RunRecording
  /** The replay, kept for a rematch (null: it did not match the link). */
  track?: Track | null
  /** "Catch me" (`pursuit`): the metres the chased friend ran. */
  fled?: number
}
/** Turn a link into a duel. A bad recording leaves the target; null when even the route set is unknown here. */
export function open(link: Challenge): Duel | null {
  const { seed, role, goal, run } = link
  if (!goal) return null
  if (run)
    try {
      const { mine, other: against, metres } = unpack64(run)
      if (mine.seed !== seed || mine.role !== role) throw Error('other run')
      return { seed, role, goal: { metres, ticks: mine.durationTicks, wallet: mine.startWallet, set: setNumber(mine.setId) }, other: against, mine }
    } catch (error) {
      console.warn('Challenge recording unusable, racing the target', error)
    }
  const setId = 'city-' + goal.set
  if (!sets.all().some((s) => s.id === setId && (s.rules ?? 1) >= 5)) return null
  return { seed, role, goal, other: pilot(other(role), seed, setId, role === 'chaser' ? scriptedWallet : 0) }
}

/** The challenger's run, tick by tick: what the street figure and the live gap read. */
export interface Track {
  ticks: number
  z: Float32Array
  /** Four values a tick: lane (plus three times the alley of a fork), lean, hit, knock. */
  body: Int8Array
}
/**
 * Replay the challenger's recording. A runner moves by his own inputs and the route alone; a chaser needs the runner he
 * chased. Null when the replay does not end where the link says, so a forged or outdated recording is never raced.
 * Works in short slices with `pause` between them, so the loading screen stays alive.
 */
export async function trace(d: Duel, pause: () => Promise<unknown> = () => new Promise((r) => setTimeout(r))): Promise<Track | null> {
  if (!d.mine) return null
  const { mine, role } = d,
    ticks = mine.durationTicks
  const items = new Route(mine.seed, mine.setId!)
  const read = reader(mine)
  const track: Track = { ticks, z: new Float32Array(ticks + 1), body: new Int8Array((ticks + 1) * 4) }
  const put = (tick: number, a: Actor) => {
    track.z[tick] = a.z
    track.body.set([a.lane + 3 * (a.fork ?? 0), a.lean, a.hit, a.knock], tick * 4)
  }
  const silent = () => {}
  let last: Actor
  if (role === 'runner') {
    const a = (last = actor(c.lead, mine.startWallet))
    put(0, a)
    for (let tick = 0; tick < ticks; tick++) {
      items.focus(a.z)
      advance(a, role, read(tick), items, silent, tick + 1)
      put(tick + 1, a)
      if (tick % 4000 === 3999) await pause()
    }
  } else {
    const against = follow(d.other, items)
    let state = initial(d.other.startWallet, mine.startWallet)
    put(0, state.chaser)
    while (!state.result && state.tick < ticks) {
      state = step(state, items, { runner: against(state), chaser: read(state.tick) }, role).state
      put(state.tick, state.chaser)
      if (state.tick % 2000 === 1999) await pause()
    }
    if (state.tick !== ticks || state.result !== mine.result) return null
    last = state.chaser
  }
  return Math.max(0, Math.floor(metresOf(role, last.z))) === d.goal.metres ? track : null
}

/**
 * Room a "catch me" leaves past the metres of the chaser who made the catch. That chaser is the autopilot, which misses
 * nothing: to beat it outright is out of a player's reach (4% of bot runs that miss a tenth of their moves), and with this
 * room six in ten win who miss a quarter of theirs (docs/catch-me/README.md).
 */
export const pursuitRoom = { share: 1.2, metres: 60 }
/**
 * "Catch me": the same run seen from behind. The player chases the challenger's recording and has to catch it in about the
 * metres it lasted. Replays the whole run for its chaser's distance; null when there is no recording, the runner got away,
 * or the replay does not end as the link says. Works in slices, like `trace`.
 */
export async function pursuit(d: Duel, pause: () => Promise<unknown> = () => new Promise((r) => setTimeout(r))): Promise<Duel | null> {
  const { mine } = d
  if (!mine || d.role !== 'runner' || mine.result !== 'chaser') return null
  const ticks = mine.durationTicks
  const items = new Route(mine.seed, mine.setId!)
  const chaser = follow(d.other, items),
    runner = reader(mine)
  let state = initial(mine.startWallet, d.other.startWallet)
  while (!state.result && state.tick < ticks) {
    state = step(state, items, { runner: runner(state.tick), chaser: chaser(state) }, 'chaser', undefined, 'chaser').state
    if (state.tick % 2000 === 1999) await pause()
  }
  if (state.tick !== ticks || state.result !== 'chaser' || Math.max(0, Math.floor(metresOf('runner', state.runner.z))) !== d.goal.metres) return null
  const metres = Math.ceil((state.chaser.z * pursuitRoom.share + pursuitRoom.metres) / 10) * 10
  const goal: Goal = { ...d.goal, metres, ticks: Math.round((ticks * metres) / state.chaser.z), wallet: d.other.startWallet }
  return { seed: d.seed, role: 'chaser', goal, other: mine, fled: d.goal.metres }
}

/** Live standing of a duel. */
export interface Standing {
  /** Whole metres ahead (+) or behind (-) of the challenger at this moment; null once their run is over. */
  gap: number | null
  /** Whole metres left to the target; negative past it. */
  left: number
  /** A runner past the target has beaten it; a chaser past it is too late. */
  state: 'racing' | 'beaten' | 'late'
}
/** Compare with the recording at the same tick, or with the target's average pace when there is no recording. */
export function standing(goal: Goal, track: Track | null | undefined, role: Role, tick: number, metres: number, out: Standing): Standing {
  const end = track?.ticks ?? goal.ticks
  if (tick > end) out.gap = null
  else out.gap = Math.round(metres - (track ? metresOf(role, track.z[tick]) : (goal.metres * tick) / goal.ticks)) || 0
  out.left = goal.metres - Math.max(0, Math.floor(metres))
  out.state = out.left >= 0 ? 'racing' : role === 'runner' ? 'beaten' : 'late'
  return out
}

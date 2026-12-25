// Camera feel: trauma, bank, spring and their limits, the run's events, and reduced motion.
import * as T from 'three'
import { describe, expect, it } from 'vitest'
import { config } from '../src/config'
import { dangerFar, dangerNear, tension } from '../src/feedback'
import { initial } from '../src/simulation'
import { Bus } from '../src/types'
import { bank, camFeel, chaseCam, jolts, maxRoll, pile, settle, shake, spotPhase, Spring, stepLength, wobble } from '../src/visual/chasecam'
import { runStride } from '../src/visual/gait'
import { calmShare, kickMax, speedFx } from '../src/visual/speedfx'

const dt = 1 / 60
/** Apply one frame to a fresh camera at the origin; returns it with its roll (radians). */
function frame(cam: ReturnType<typeof chaseCam>, state = initial(), time = dt) {
  const camera = new T.PerspectiveCamera()
  cam.apply(camera, state, 'runner', time)
  return { camera, roll: camera.rotation.z, moved: camera.position.length() }
}
/** A run with the chaser far behind (no danger) and the runner at a footfall. */
const calmRun = () => {
  const s = initial()
  s.runner.z = 0
  s.chaser.z = -100
  return s
}

describe('camera feel', () => {
  it('tension is 0 far away, 1 at the catch and rises all the way in', () => {
    expect([tension(50), tension(dangerFar), tension(dangerNear), tension(0)]).toEqual([0, 0, 1, 1])
    expect(tension(config.lead)).toBeGreaterThan(0.2)
    expect(tension(config.lead - config.penalty)).toBeGreaterThan(0.75)
    for (let g = 0; g < 10; g += 0.1) expect(tension(g + 0.1)).toBeLessThanOrEqual(tension(g))
  })
  it('the stride bob keeps the pace of the drawn feet', () => {
    for (const v of [6, 11, 11.15]) expect(stepLength(v)).toBeCloseTo(runStride(v) / 2, 9)
  })
  it('trauma adds up to 1, fades to 0 and never goes below', () => {
    expect(pile(0.8, 0.9)).toBe(1)
    expect(settle(1, 0.2)).toBeCloseTo(0.7)
    expect(settle(0.1, 5)).toBe(0)
    expect(settle(0.5, -1)).toBe(0.5)
    for (let t = 0; t < 20; t += 0.013) for (const c of [1, 2, 3, 4]) expect(Math.abs(wobble(t, c))).toBeLessThanOrEqual(1)
  })
  it('banks into a lane change, both ways alike, within its limit', () => {
    expect(bank(0)).toBeCloseTo(0)
    expect(bank(16)).toBe(-maxRoll)
    expect(bank(-16)).toBe(maxRoll)
    const cam = chaseCam(() => false),
      s = calmRun()
    let least = 0
    for (let lean = 16; lean >= -30; lean--) {
      s.runner.lean = Math.max(0, lean)
      least = Math.min(least, frame(cam, s).roll)
    }
    // Clockwise for a move to the right, a good part of the bank, then level again.
    expect(least).toBeLessThan(-maxRoll * 0.5)
    expect(least).toBeGreaterThanOrEqual(-maxRoll)
    expect(Math.abs(frame(cam, s).roll)).toBeLessThan(0.002)
  })
  it('the spring arrives without overshoot and takes the same path at 30 and 120 Hz', () => {
    const slow = new Spring(15),
      fast = new Spring(15)
    for (let i = 0; i < 30; i++) {
      slow.step(1, 1 / 30)
      for (let k = 0; k < 4; k++) fast.step(1, 1 / 120)
      expect(slow.value).toBeCloseTo(fast.value, 9)
      expect(slow.value).toBeLessThanOrEqual(1)
    }
    expect(slow.value).toBeCloseTo(1, 4)
    const held = slow.value
    expect(slow.step(0, 0)).toBe(held)
  })
  it('a hit shakes at once and is over within a second; the shake stays in its limits', () => {
    const cam = chaseCam(() => false),
      s = calmRun()
    cam.jolt(1)
    let most = 0
    for (let i = 0; i < 60; i++) {
      const f = frame(cam, s)
      most = Math.max(most, f.moved)
      expect(Math.abs(f.camera.position.x)).toBeLessThanOrEqual(shake.move)
      expect(Math.abs(f.roll)).toBeLessThanOrEqual(shake.roll + 1e-6)
    }
    expect(most).toBeGreaterThan(0.04)
    expect(cam.trauma).toBe(0)
    expect(frame(cam, s).moved).toBeLessThan(1e-3)
  })
  it('a punch pushes forward by what was asked and comes back', () => {
    const cam = chaseCam(() => false),
      s = calmRun()
    cam.push(0.7)
    let ahead = 0
    for (let i = 0; i < 90; i++) ahead = Math.max(ahead, -frame(cam, s).camera.position.z)
    expect(ahead).toBeGreaterThan(0.6)
    expect(ahead).toBeLessThanOrEqual(0.701)
    expect(Math.abs(frame(cam, s).camera.position.z)).toBeLessThan(0.001)
  })
  it('danger lowers the camera and leans it in; it never rises into a ceiling (0.25 m of room)', () => {
    const cam = chaseCam(() => false),
      s = calmRun()
    s.chaser.z = -1.5
    let last = frame(cam, s)
    for (let i = 0; i < 240; i++) last = frame(cam, s)
    expect(last.camera.position.y).toBeLessThan(-0.1)
    expect(last.camera.position.z).toBeLessThan(-0.2)
    cam.jolt(1)
    s.chaser.z = -100
    for (let i = 0; i < 240; i++) {
      s.runner.z += config.speed.runner * dt
      cam.jolt(1)
      expect(frame(cam, s).camera.position.y).toBeLessThan(0.2)
    }
  })
  it('getting up after a fall lands with a small jolt', () => {
    const cam = chaseCam(() => false),
      s = calmRun()
    for (const knock of [57, 40, 20]) {
      s.runner.knock = knock
      frame(cam, s)
    }
    expect(cam.trauma).toBe(0)
    s.runner.knock = 19
    frame(cam, s)
    expect(cam.trauma).toBeCloseTo(jolts.land)
  })
  it('reduced motion leaves the camera exactly where it was, whatever happens, and may change mid-run', () => {
    let calm = true
    const cam = chaseCam(() => calm),
      s = initial()
    s.chaser.z = s.runner.z - 1
    s.runner.lean = 16
    for (let i = 0; i < 30; i++) {
      cam.jolt(1)
      cam.push(1)
      const { camera } = frame(cam, s)
      expect(camera.position.toArray()).toEqual([0, 0, 0])
      expect(camera.quaternion.toArray()).toEqual([0, 0, 0, 1])
    }
    calm = false
    expect(frame(cam, s).moved).toBeGreaterThan(0)
  })
  it('answers the events of its own role: hits once, close calls only after steering, bribes and the catch', () => {
    const bus = new Bus()
    const log: [string, number][] = []
    const acted = camFeel(bus, 'runner', { jolt: (n) => log.push(['jolt', n]), push: (n) => log.push(['push', n]) })
    const tick = (t: number, hit = false) => bus.emit('distanceChanged', { gap: 5, previous: 5, metres: 1, wallet: 0, price: 1000, taken: 0, hit, tick: t })
    tick(100)
    bus.emit('nearMiss', 'runner')
    expect(log).toEqual([])
    acted()
    tick(110)
    bus.emit('nearMiss', 'chaser')
    expect(log).toEqual([])
    bus.emit('nearMiss', 'runner')
    expect(log.splice(0)).toEqual([['jolt', jolts.close]])
    tick(200)
    bus.emit('nearMiss', 'runner')
    expect(log).toEqual([])
    tick(201, true)
    tick(202, true)
    expect(log.splice(0)).toEqual([['jolt', jolts.hit]])
    bus.emit('bribe', 1000)
    bus.emit('caught', undefined)
    expect(log.map(([k]) => k)).toEqual(['jolt', 'push', 'jolt', 'push'])
  })
  it('reduced motion keeps only a hint of the speed kick and no speed lines', () => {
    const camera = new T.PerspectiveCamera(65, 0.5, 0.05, 110)
    const fx = speedFx(2, camera, new T.Scene(), () => true)
    let z = 0
    for (let i = 1; i < 240; i++) fx.update((z += (config.speed.runner * 1.4) / 60), i, config.speed.runner, true, false, dt)
    expect(fx.kick).toBeCloseTo(kickMax * calmShare, 2)
    expect(fx.lines!.mesh.count).toBe(0)
    fx.dispose()
  })
})

it('the menu figures step as often as in a run', () => {
  for (const v of [11, 11.15]) {
    // The phase a run at `v` reaches after 2 s of road (hero.ts heroState).
    expect(spotPhase(2, v)).toBeCloseTo((2 * Math.PI * v * 2) / runStride(v), 9)
    // Between four and five steps a second.
    expect(spotPhase(1, v) / Math.PI).toBeGreaterThan(4)
    expect(spotPhase(1, v) / Math.PI).toBeLessThan(5)
  }
})

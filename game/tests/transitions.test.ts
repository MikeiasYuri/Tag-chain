// The heroes' moves run into each other (view only): no joint may jump from one tick to the next.
import { expect, it, vi } from 'vitest'
import * as T from 'three'
import { action, blendedPose, leaning, stumbling, tag } from '../src/skins/poses'

it('a lane change and a stumble start and end in the stride', () => {
  for (const s of [1, -1]) {
    expect(leaning(s)).toBeCloseTo(0)
    expect(leaning(s * 0.001)).toBeCloseTo(0, 4)
    expect(Math.abs(leaning(s * 0.6))).toBeGreaterThan(0.95)
    expect(Math.sign(leaning(s * 0.6))).toBe(s)
  }
  expect(stumbling(1)).toBeCloseTo(0)
  expect(stumbling(0)).toBeCloseTo(0)
  expect(stumbling(0.6)).toBeCloseTo(1)
})
vi.mock('../src/skins/kit', async (original) => ({
  ...(await original<object>()),
  fetchBlob: () => Promise.resolve(new Blob()),
  fromBlob: () => Promise.resolve(new T.Texture()),
}))
it('no joint of a hero jumps through a lane change, a stumble, a fall and the end of the run', async () => {
  const inline = import.meta.glob<string>('../src/visual/humans/mh-runner.bin', { query: '?inline', import: 'default', eager: true })
  const text = atob(Object.values(inline)[0].split(',')[1]), bytes = Uint8Array.from(text, (c) => c.charCodeAt(0))
  vi.stubGlobal('fetch', () => Promise.resolve({ arrayBuffer: () => Promise.resolve(bytes.buffer) }))
  const { loadHuman } = await import('../src/visual/mh')
  const h = await loadHuman('mh-runner')
  vi.unstubAllGlobals()
  const bones: T.Object3D[] = []
  h.root.traverse((n) => { if (n instanceof T.Bone) bones.push(n) })
  const stride = h.stride(11)
  /** Largest turn of any joint in one tick (radians) and of the body's height (file units) over a sequence of states. */
  function worst(states: { lean?: number; knock?: number; result?: string; after?: number }[]) {
    let turn = 0, drop = 0
    const before = bones.map(() => new T.Quaternion())
    let y = 0, z = 0, first = true
    for (const s of states) {
      // Knocked down or done, they stand still.
      if (!s.knock && !s.result) z += 11 / 60
      const { pose, t } = action({ lean: s.lean ?? 0, knock: s.knock ?? 0 } as never, s.result, 'runner')
      h.animate(pose, (2 * Math.PI * z) / stride, t, 11, s.result ? Math.min(1, (s.after ?? 1) / 0.3) : 1)
      if (!first) {
        bones.forEach((b, i) => { turn = Math.max(turn, before[i].angleTo(b.quaternion)) })
        drop = Math.max(drop, Math.abs(h.rig.body.position.y - y))
      }
      first = false
      bones.forEach((b, i) => before[i].copy(b.quaternion))
      y = h.rig.body.position.y
    }
    return { turn: +turn.toFixed(2), drop: +drop.toFixed(3) }
  }
  const run = Array.from({ length: 40 }, () => ({}))
  const count = (from: number, key: 'lean' | 'knock') => Array.from({ length: from }, (_, i) => ({ [key]: from - i }))
  const plain = worst(run)
  const moves = {
    lane: worst([...run, ...count(16, 'lean'), ...run]),
    stumble: worst([...run, ...count(19, 'knock'), ...run]),
    fall: worst([...run, ...count(57, 'knock'), ...run]),
    caught: worst([...run, ...Array.from({ length: 40 }, (_, i) => ({ result: 'chaser', after: i / 60 }))]),
    away: worst([...run, ...Array.from({ length: 40 }, (_, i) => ({ result: 'runner', after: i / 60 }))]),
  }
  // Before the poses ran into each other: 0.82 in a stumble, 2.23 in a fall and at the end of a run.
  for (const [name, m] of Object.entries(moves)) {
    expect(m.turn, name).toBeLessThan(plain.turn + 0.2)
    expect(m.drop, name).toBeLessThan(0.1)
  }
})
it('no joint of a plain figure (lite) jumps when it falls, gets up or stops, and its fall starts in the stride', () => {
  const pivot = () => new T.Object3D()
  const rig = {
    body: pivot(), torso: pivot(), head: pivot(),
    arms: [0, 1].map(() => ({ shoulder: pivot(), elbow: pivot() })),
    legs: [0, 1].map(() => ({ hip: pivot(), knee: pivot(), ankle: pivot() })),
  }
  const joints = [rig.body, rig.torso, rig.head, ...rig.arms.flatMap((a) => [a.shoulder, a.elbow]), ...rig.legs.flatMap((l) => [l.hip, l.knee, l.ankle])]
  const move = blendedPose(rig)
  /** Largest turn of any joint and largest step of the body's height in one tick. */
  const worst = (states: { knock?: number; result?: string; after?: number }[]) => {
    let turn = 0, drop = 0
    let before: T.Quaternion[] | undefined, y = 0
    states.forEach((s, tick) => {
      const { pose, t } = action({ lean: 0, knock: s.knock ?? 0 } as never, s.result, 'runner')
      move(pose, tick * 0.23, t, s.result ? Math.min(1, (s.after ?? 0) / 0.3) : 1)
      if (before) {
        joints.forEach((j, i) => { turn = Math.max(turn, before![i].angleTo(j.quaternion)) })
        drop = Math.max(drop, Math.abs(rig.body.position.y - y))
      }
      before = joints.map((j) => j.quaternion.clone())
      y = rig.body.position.y
    })
    return { turn, drop }
  }
  const run = Array.from({ length: 30 }, () => ({}))
  const plain = worst(run)
  // Every phase of the stride a fall can begin in.
  for (let k = 0; k < 28; k += 4) {
    const lead = run.slice(0, 2 + k)
    const fall = worst([...lead, ...Array.from({ length: 38 }, (_, i) => ({ knock: 57 - i })), ])
    const end = worst([...lead, ...Array.from({ length: 30 }, (_, i) => ({ result: 'chaser', after: i / 60 }))])
    for (const m of [fall, end]) {
      expect(m.turn).toBeLessThan(plain.turn + 0.2)
      expect(m.drop).toBeLessThan(0.1)
    }
  }
})

it('a tag stretches the chaser\'s arm by degrees and leaves the caught runner in the settled pose', () => {
  const pivot = () => new T.Object3D()
  const rig = {
    body: pivot(), torso: pivot(), head: pivot(),
    arms: [0, 1].map(() => ({ shoulder: pivot(), elbow: pivot() })),
    legs: [0, 1].map(() => ({ hip: pivot(), knee: pivot(), ankle: pivot() })),
  }
  tag(rig, 'run', 0, 1)
  expect(rig.arms[1].shoulder.rotation.x).toBe(0)
  tag(rig, 'run', 1, 1)
  expect(rig.arms[1].shoulder.rotation.x).toBeGreaterThan(1.5)
  expect(rig.arms[0].shoulder.rotation.x).toBe(0)
  for (const [blend, up] of [[0, 0], [0.5, 1.6], [1, 0]] as const) {
    rig.arms.forEach((a) => a.shoulder.rotation.set(0, 0, 0))
    tag(rig, 'caught', 0, blend)
    expect(rig.arms[0].shoulder.rotation.x).toBeCloseTo(up)
  }
})

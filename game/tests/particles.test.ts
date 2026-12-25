import { expect, it } from 'vitest'
import * as T from 'three'
import { particleCap, particles, type Kind, type Seen } from '../src/visual/particles'

const kinds: Kind[] = ['dust', 'spark', 'trail', 'cash']
it('has no pool on lite and caps medium and max', () => {
  expect(particles('lite')).toBeUndefined()
  expect(particleCap('medium')).toBe(24)
  expect(particleCap('max')).toBe(64)
  const p = particles('max')!
  expect(p.mesh.geometry.index!.count / 3).toBe(2)
  expect(p.cap * 2).toBeLessThanOrEqual(128)
  const m = p.mesh.material as T.ShaderMaterial
  expect(m.depthWrite).toBe(false)
  expect(Object.values(m).some((v) => v instanceof T.Texture)).toBe(false)
})
for (const tier of ['medium', 'max'] as const)
  it(tier + ' never allocates after warm-up and never exceeds the cap', () => {
    const p = particles(tier)!
    const mesh = p.mesh,
      geometry = mesh.geometry,
      matrix = mesh.instanceMatrix,
      matrixArray = matrix.array,
      tint = geometry.getAttribute('tint'),
      tintArray = tint.array,
      arrays = [...p.arrays]
    for (let i = 0; i < 1000; i++) {
      p.emit(kinds[i % 4], i * 0.1, 0, i, i)
      p.update(i % 3 === 0 ? 0 : 1 / 60)
      expect(mesh.count).toBeLessThanOrEqual(p.cap)
    }
    expect(mesh.count).toBeGreaterThan(0)
    expect(p.mesh).toBe(mesh)
    expect(mesh.geometry).toBe(geometry)
    expect(mesh.instanceMatrix).toBe(matrix)
    expect(mesh.instanceMatrix.array).toBe(matrixArray)
    expect(geometry.getAttribute('tint')).toBe(tint)
    expect(tint.array).toBe(tintArray)
    p.arrays.forEach((a, i) => expect(a).toBe(arrays[i]))
    expect(matrixArray.length).toBe(p.cap * 16)
  })
it('expires particles, hides the mesh with none alive and keeps them still at dt 0', () => {
  const p = particles('max')!
  p.emit('dust', 0, 0, 0, 1)
  p.update(0)
  expect(p.mesh.count).toBe(6)
  expect(p.mesh.visible).toBe(true)
  const before = Array.from(p.mesh.instanceMatrix.array)
  p.update(0)
  expect(Array.from(p.mesh.instanceMatrix.array)).toEqual(before)
  p.update(0.3)
  expect(p.mesh.count).toBe(6)
  for (let i = 0; i < 10; i++) p.update(0.1)
  expect(p.mesh.count).toBe(0)
  expect(p.mesh.visible).toBe(false)
})
const who = (hit = 0, wallet = 0, dashT = 0) => ({ hit, wallet, dashT })
function play(p: NonNullable<ReturnType<typeof particles>>) {
  const r = new T.Vector3(0, 0, 10),
    c = new T.Vector3(0, 0, 6)
  const out: number[][] = []
  for (let tick = 0; tick < 120; tick++) {
    const state: Seen = {
      tick,
      result: tick >= 100 ? 'chaser' : null,
      runner: who(tick >= 20 && tick < 40 ? 40 - tick : 0, tick >= 50 ? 5 : 0, tick >= 60 && tick < 80 ? 1 : 0),
      chaser: who(),
    }
    r.z += 0.1
    c.z += 0.12
    p.watch(state, r, c, 1 / 60)
    out.push([p.mesh.count, ...Array.from(p.mesh.instanceMatrix.array.slice(0, 16 * p.mesh.count))])
  }
  return out
}
it('emits from state changes only, the same way for the same inputs', () => {
  const a = particles('max')!,
    b = particles('max')!
  const first = play(a)
  expect(play(b)).toEqual(first)
  // Nothing before the hit at tick 20; dust on the hit; cash at 50; sparks on the catch at 100.
  expect(first[19][0]).toBe(0)
  expect(first[20][0]).toBe(6)
  expect(first[50][0]).toBeGreaterThanOrEqual(6)
  expect(first[100][0]).toBeGreaterThanOrEqual(10)
  // A rewind (tick going back) sets a new baseline and emits nothing.
  const c = particles('medium')!
  c.watch({ tick: 5, result: null, runner: who(9, 9), chaser: who() }, new T.Vector3(), new T.Vector3(), 0)
  expect(c.mesh.count).toBe(0)
  c.watch({ tick: 1, result: 'chaser', runner: who(30, 30), chaser: who(5, 5) }, new T.Vector3(), new T.Vector3(), 0)
  expect(c.mesh.count).toBe(0)
  c.watch({ tick: 2, result: 'chaser', runner: who(29, 30), chaser: who(4, 5) }, new T.Vector3(), new T.Vector3(), 0)
  expect(c.mesh.count).toBe(0)
})
it('leaves a short trail only while an actor dashes', () => {
  const p = particles('max')!,
    at = new T.Vector3()
  for (let tick = 0; tick < 10; tick++) p.watch({ tick, result: null, runner: who(), chaser: who() }, at, at, 1 / 60)
  expect(p.mesh.count).toBe(0)
  for (let tick = 10; tick < 20; tick++) p.watch({ tick, result: null, runner: who(0, 0, 1), chaser: who() }, at, at, 1 / 60)
  expect(p.mesh.count).toBe(5)
  for (let tick = 20; tick < 60; tick++) p.watch({ tick, result: null, runner: who(), chaser: who() }, at, at, 1 / 60)
  expect(p.mesh.count).toBe(0)
})

it.each(kinds)('%s fades and changes size smoothly with frame-independent drag and gravity', (kind) => {
  const a = particles('medium')!, b = particles('medium')!
  for (const p of [a, b]) p.emit(kind, 0, 0, 0, 42)
  const [pos, vel, age, life, sizes, rgba] = a.arrays
  const lift = vel[1], speed = Math.hypot(vel[0], vel[2])
  const quarter = life[0] / 4
  a.update(NaN)
  a.update(-1)
  expect(age[0]).toBe(0)
  a.update(quarter)
  b.update(quarter / 2)
  b.update(quarter / 2)
  expect(Math.hypot(vel[0], vel[2])).toBeLessThan(speed)
  expect(vel[1]).toBeLessThan(lift)
  for (let i = 0; i < 3; i++) expect(pos[i]).toBeCloseTo(b.arrays[0][i], 6)
  const blend = 0.15625 // smoothstep at one quarter
  expect(a.mesh.instanceMatrix.array[0]).toBeCloseTo(sizes[0] + (sizes[1] - sizes[0]) * blend)
  expect(a.mesh.geometry.getAttribute('tint').getW(0)).toBeCloseTo(rgba[3] * (1 - blend))
  if (kind === 'cash') expect(a.mesh.instanceMatrix.array[2]).toBeCloseTo(a.arrays[7][0] + 1.25)
  a.update(1)
  expect(a.mesh.visible).toBe(false)
  a.dispose()
  b.dispose()
})

for (const tier of ['medium', 'max'] as const) {
  it(tier + ' tracks both dashes on odd and skipped ticks without duplicating frames', () => {
    const p = particles(tier)!, at = new T.Vector3()
    for (const tick of [1, 1, 3, 7, 9]) {
      at.x = tick
      p.watch({ tick, runner: who(0, 0, 1), chaser: who(0, 0, 1), result: null }, at, at, 0)
    }
    expect(p.mesh.count).toBe(8)
    expect(p.mesh.instanceMatrix.array[2 * 16 + 4]).toBe(-1)
    expect(p.arrays[6].filter(id => id === 5)).toHaveLength(tier === 'medium' ? 4 : 0)
    p.dispose()
  })

  it(tier + ' preserves a single contact burst on a full pool or a long first frame', () => {
    const at = new T.Vector3(), state = { tick: 20, runner: who(), chaser: who(), result: 'chaser' }
    for (const full of [true, false]) {
      const p = particles(tier)!
      if (full) {
        p.watch({ ...state, result: null }, at, at, 0)
        for (let i = 0; i < 20; i++) p.emit('cash', 0, 0, 0, i)
      }
      p.watch(state, at, at, full ? 0 : 1)
      p.watch(state, at, at, 0)
      const sparks = tier === 'medium' ? 6 : 10
      // The sparks and one flash.
      expect(p.mesh.count).toBe(full ? p.cap : sparks + 1)
      expect(p.arrays[6].filter(id => id === 2)).toHaveLength(sparks)
      p.watch({ ...state, tick: 0, result: null }, at, at, 0)
      expect(p.mesh.count).toBe(0)
      p.dispose()
    }
  })
}

const runner = (z: number, more: object = {}) => ({ ...who(), z, lean: 0, knock: 0, ...more })
it.each(['medium', 'max'] as const)('%s: dust at every footfall, in the colour of the ground, none lying down', (tier) => {
  const count = (soil: string, knock = 0) => {
    const p = particles(tier)!, at = new T.Vector3()
    p.soil = soil
    let steps = 0, before = 0
    for (let tick = 0; tick < 120; tick++) {
      at.z = -tick * 11 / 60
      p.watch({ tick, result: null, runner: runner(-at.z, { knock }), chaser: who() }, at, new T.Vector3(), 1 / 60)
      if (p.mesh.count > before) steps++
      before = p.mesh.count
      expect(p.mesh.count).toBeLessThanOrEqual(p.cap)
    }
    return { steps, alpha: p.arrays[5][3] }
  }
  // 4.7 steps a second.
  expect(count('street').steps).toBeGreaterThanOrEqual(8)
  expect(count('street').steps).toBeLessThanOrEqual(10)
  expect(count('street', 50).steps).toBe(0)
  expect(count('courtyard').alpha).toBeGreaterThan(count('street').alpha)
  expect(count('station').alpha).toBeLessThan(count('street').alpha)
})
it('a cloud where a body lands, notes and a flash when the bribe is handed over', () => {
  const p = particles('max')!, at = new T.Vector3()
  const see = (tick: number, r: object) => p.watch({ tick, result: null, runner: runner(5, r), chaser: who() }, at, at, 1 / 60)
  const alive = (id: number) => p.arrays[6].filter((k, i) => k === id && p.arrays[3][i] > 0).length
  see(1, { knock: 43, wallet: 1500 })
  expect(p.mesh.count).toBe(0)
  see(2, { knock: 42, wallet: 1500 })
  expect(alive(7)).toBe(9)
  see(3, { knock: 41, wallet: 500 })
  expect([alive(7), alive(8), alive(9)]).toEqual([9, 1, 10])
})
it.each(['medium', 'max'] as const)('%s: one glow a bundle, a crossed pair counts once, never past the pool or out of sight', (tier) => {
  const p = particles(tier)!, eye = new T.Vector3()
  const cash = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 200)
  const put = (z: number[]) => {
    z.forEach((d, i) => cash.setMatrixAt(i, new T.Matrix4().makeTranslation(0, 1, -d)))
    cash.count = z.length
    p.update(0)
    p.glow(cash, 0, eye)
    return p.mesh.count
  }
  expect(put([10, 10.1, 20, 90])).toBe(2)
  expect(p.mesh.visible).toBe(true)
  expect(put(Array.from({ length: 70 }, (_, i) => i + 1))).toBe(p.cap)
  expect(put([])).toBe(0)
  expect(p.mesh.visible).toBe(false)
  // The glow takes no slot: the pool stays empty.
  expect(p.arrays[3].some((l) => l > 0)).toBe(false)
})

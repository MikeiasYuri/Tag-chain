import { expect, it, vi } from 'vitest'
import * as T from 'three'
import { batch, cars, carType, fleet, limit, minibusType, plainFrom, scheme, size } from '../src/visual/fleet'
import { bodies } from '../src/visual/bodies'
import { car, farDetail, minibus, sedan, van, vanDoor, vanDoorPanel, vehicleMaterial } from '../src/visual/vehicles'
import { streetFor } from '../src/visual/tiers'
import { vanState } from '../src/crowd'
import { release } from '../src/render'

const at = { x: 0, z: 0, yaw: 0 }
const type = cars.get('sedan')
/** The model a type is drawn with. */
const shapeOf = (body: string, detail: number) => (body === 'bus' ? minibus(0xffffff, detail) : car(bodies.get(body), 0xffffff, detail))
it('chooses reproducible vehicles and paints independent of draw order', () => {
  const keys = Array.from({ length: 500 }, (_, i) => i)
  const pick = (key: number) => {
    const t = carType(7, key)
    return [t.id, scheme(7, key, t)]
  }
  const first = keys.map(pick)
  expect(keys.reverse().map(pick).reverse()).toEqual(first)
  // Every type with every paint of its own (a taxi's yellow stands in its list more than once).
  expect(new Set(first.map((x) => x.join())).size).toBe(cars.all().reduce((n, t) => n + new Set(t.paints).size, 0))
  // Minibuses drive on the road beside the pavement alone.
  expect(keys.some((k) => carType(7, k) === minibusType)).toBe(false)
  expect(keys.some((k) => carType(7, k, true) === minibusType)).toBe(true)
  expect(keys.some((k) => carType(8, k) !== carType(7, k))).toBe(true)
})
it('keeps Lite outside vehicle loading', () => {
  const map = new T.Texture()
  expect(streetFor('lite', { asphalt: map, paving: map, facades: map } as Parameters<typeof streetFor>[1])).toBe(false)
})
for (const tier of ['medium', 'max'] as const) {
  const detail = tier === 'max' ? 2 : 1
  it(tier + ' draws every type at its real length, centred on the footprint, and within a lane in width', () => {
    const count = (s: ReturnType<typeof sedan>) => s.triangles + (s.glass?.triangles ?? 0)
    console.log(tier, ...bodies.all().map((b) => b.id + ' ' + count(shapeOf(b.id, detail))), 'bus', count(shapeOf('bus', detail)), 'van', count(van(true, detail)) + vanDoorPanel(true).triangles)
    for (const t of [...cars.all(), minibusType]) {
      const shape = shapeOf(t.body, detail)
      const layers = shape.glass ? [shape.build(), shape.glass.build()] : [shape.build()]
      const scale = size(t, layers)
      let w = 0,
        front = 0,
        rear = 0
      for (const g of layers) {
        const pos = g.getAttribute('position')
        for (let i = 0; i < pos.count; i++) {
          const z = pos.getZ(i)
          w = Math.max(w, Math.abs(pos.getX(i)) * scale.x)
          front = Math.max(front, -z * scale.z)
          rear = Math.max(rear, z * scale.z)
        }
      }
      // Mirrors included, the widest car stays inside the narrowest blocking lane (courtyard, 2.2 m); the minibus keeps to its road.
      expect(w).toBeLessThanOrEqual(t === minibusType ? 1.2 : 1.1)
      expect(Math.max(front, rear)).toBeCloseTo(t.length / 2, 2)
      // Centred on the footprint within 10 cm (the model's bumpers are not quite symmetric).
      expect(Math.abs(front - rear)).toBeLessThan(0.1)
    }
  })
  it(tier + ' keeps constant draw batches and releases instances, surfaces and shadows', () => {
    const texture = new T.Texture()
    const fleet = batch(sedan(true, 0xffffff, detail), tier, false, texture)
    const layers = fleet.group.children as T.InstancedMesh[]
    const dispose = vi.fn()
    for (const mesh of layers) {
      mesh.addEventListener('dispose', dispose)
      mesh.geometry.addEventListener('dispose', dispose)
      ;(mesh.material as T.Material).addEventListener('dispose', dispose)
    }
    texture.addEventListener('dispose', dispose)
    for (const count of [1, 12, 0]) {
      fleet.begin()
      for (let i = 0; i < count; i++) fleet.put(at, 0, 0, i, type, 0xffffff)
      fleet.end()
      expect(layers.length).toBe(detail + 1)
      expect(layers.every((m) => m.count === count)).toBe(true)
      if (count > 1) expect(layers[0].geometry.getAttribute('drive').getX(1)).toBeGreaterThan(0)
    }
    release(fleet.group)
    expect(dispose).toHaveBeenCalledTimes(layers.length * 3 + 1)
  })
  it(tier + ' slides the van panel with the simulation on both sides within the kerb rectangle', () => {
    const b = batch(van(true, detail), tier, true, new T.Texture())
    for (const side of [-1, 1]) {
      const v = { side, z: 0, roll: 0, stop: 90, open: 120, officers: [] }
      for (const tick of [120, 129, 138]) {
        const { door, x } = vanState(v, tick)!
        b.begin()
        b.put({ ...at, x }, 0, (side * Math.PI) / 2, 0, type, 0xffffff, -side, door)
        b.end()
        b.group.updateMatrixWorld()
        const meshes = b.group.children as T.InstancedMesh[]
        const panel = meshes[meshes.length - 1]
        const m = new T.Matrix4()
        panel.getMatrixAt(0, m)
        m.premultiply(panel.matrixWorld)
        expect(m.elements[12]).toBeCloseTo(x + side * door * vanDoor.slide * 0.98)
        expect(m.elements[14]).toBeCloseTo(0.83 * vanDoor.out * Math.min(1, door * 4))
        for (const mesh of meshes) {
          if (mesh.material instanceof T.MeshBasicMaterial) continue
          mesh.getMatrixAt(0, m)
          mesh.geometry.computeBoundingBox()
          const box = mesh.geometry.boundingBox!.clone().applyMatrix4(m.premultiply(mesh.matrixWorld))
          expect(Math.max(box.max.x - x, x - box.min.x)).toBeLessThanOrEqual(2.6)
          expect(Math.max(box.max.z, -box.min.z)).toBeLessThanOrEqual(1)
        }
      }
    }
    release(b.group)
  })
}
it('the plain model of distant cars is under half of the medium one and as long as the near one, for every body', () => {
  for (const id of [...bodies.all().map((b) => b.id), 'bus']) {
    const near = shapeOf(id, 1),
      far = shapeOf(id, farDetail)
    const count = (s: typeof near) => s.triangles + (s.glass?.triangles ?? 0)
    expect(count(far)).toBeLessThan(count(near) / 2)
    const box = (s: typeof near) => {
      const b = new T.Box3()
      for (const g of [s.build(), ...(s.glass ? [s.glass.build()] : [])]) b.union(new T.Box3().setFromBufferAttribute(g.getAttribute('position') as T.BufferAttribute))
      return b.getSize(new T.Vector3())
    }
    // The swap happens in view, so the silhouette must not change size (a bus's far model has no collar round its roof edge).
    expect(box(far).z).toBeCloseTo(box(near).z, 1)
    expect(Math.abs(box(far).y - box(near).y)).toBeLessThan(0.06)
  }
})
it('lists few enough marks for the material: 31 per body, 8 per triangle', () => {
  for (const id of [...bodies.all().map((b) => b.id), 'bus'])
    for (const d of [farDetail, 1, 2]) {
      const s = shapeOf(id, d)
      expect(s.look!.marks.length).toBeLessThanOrEqual(31)
      for (const g of [s.build(), ...(s.glass ? [s.glass.build()] : [])]) expect(g.userData.marksPerTriangle, id + d).toBeLessThanOrEqual(8)
    }
})
it('lights the taxi sign on taxis alone', () => {
  const b = batch(shapeOf('sedan', 1), 'medium', false, new T.Texture())
  b.begin()
  b.put(at, 0, 0, 0, cars.get('taxi'), 0xffffff)
  b.put(at, 0, 0, 0, type, 0xffffff)
  b.end()
  const drive = (b.group.children[0] as T.InstancedMesh).geometry.getAttribute('drive')
  expect([drive.getY(0), drive.getY(1)]).toEqual([1, 0])
  release(b.group)
})
for (const tier of ['medium', 'max'] as const)
  it(tier + ' draws near cars in full and distant ones plain, within one shared limit and one shadow texture', () => {
    // The footprint picture is painted on a canvas; its pixels do not matter here.
    const pen = new Proxy({}, { get: () => () => pen, set: () => true })
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) })
    const f = fleet(tier, { attach() {} } as never, { initTexture() {} } as never)
    const pairs = [...f.pairs.values()]
    const drawn = (kind: 'near' | 'plain') => pairs.reduce((n, p) => n + (p[kind].group.children[0] as T.InstancedMesh).count, 0)
    for (const p of pairs) expect(p.plain.shade).toBe(p.near.shade)
    expect(new Set(f.batches.map((b) => b.shade)).size).toBe(2)
    f.begin({ x: 0, z: 0 })
    f.car({ x: 0, z: 1 - plainFrom, yaw: 0 }, 0, 0, 0, 3, 1)
    f.car({ x: 0, z: -1 - plainFrom, yaw: 0 }, 0, 0, 0, 3, 2)
    expect([drawn('near'), drawn('plain')]).toEqual([1, 1])
    for (let i = 0; i < 40; i++) f.car({ x: 0, z: i % 2 ? -5 : -80, yaw: 0 }, 0, 0, 0, 3, i)
    expect(drawn('near') + drawn('plain')).toBe(limit)
    expect(f.room()).toBe(0)
    vi.unstubAllGlobals()
  })
it('keeps the seats and headliner of a max car under its roof, for every body', () => {
  const out: string[] = []
  for (const { id, keys } of bodies.all()) {
    const model = shapeOf(id, 2)
    const shell = new T.Mesh(model.glass!.build(), new T.MeshBasicMaterial({ side: T.DoubleSide }))
    const g = model.build(), pos = g.getAttribute('position'), part = g.getAttribute('cell')
    const ray = new T.Raycaster(), up = new T.Vector3(0, 1, 0), from = new T.Vector3()
    const belt = Math.max(...keys.map((k) => k[3])) + 0.12
    // Part 7 is the interior; everything above the belt line needs roof or glass over it.
    for (let i = 0; i < pos.count; i++) {
      if (part.getX(i) !== 7 || pos.getY(i) < belt) continue
      ray.set(from.fromBufferAttribute(pos as T.BufferAttribute, i), up)
      if (!ray.intersectObject(shell).length) out.push(id + ' ' + from.toArray().map((v) => v.toFixed(2)).join())
    }
  }
  expect([...new Set(out)]).toEqual([])
})
it('gives a max car back the light its clear coat takes away when there is no reflection map', () => {
  const s = { uniforms: {}, vertexShader: T.ShaderLib.physical.vertexShader, fragmentShader: T.ShaderLib.physical.fragmentShader }
  vehicleMaterial(sedan(true, 0xffffff, 2).look!, 'max').onBeforeCompile(s as never, undefined as never)
  const at = s.fragmentShader.indexOf('defined( USE_CLEARCOAT ) && !defined( USE_ENVMAP )')
  expect(at).toBeGreaterThan(s.fragmentShader.indexOf('clearcoatSpecularDirect'))
  expect(at).toBeLessThan(s.fragmentShader.indexOf('#include <opaque_fragment>'))
})

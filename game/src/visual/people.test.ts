import { expect, it, vi } from 'vitest'
import * as T from 'three'
import { content } from '../content'
import { granny, segments } from '../routes'
import { pose } from '../world'
import { decodePeople, peopleRig } from './people'
import { pedestrians } from './pedestrians'

const file = import.meta.glob<string>('./people/people.bin', { query: '?inline', import: 'default', eager: true })
const bytes = Uint8Array.from(atob(file['./people/people.bin'].split(',')[1]), (c) => c.charCodeAt(0))
const figures = () => decodePeople(bytes.buffer)
const officers = ['leather', 'cap', 'navy', 'pixel']
const make = (max = true) => pedestrians(new T.Scene(), max, { attach: vi.fn() }, { people: { figures: figures(), map: new T.Texture() } })
type Batch = ReturnType<typeof make>
const kindOf = (id: string) => (officers.includes(id) ? 'officer' : id === 'scarf' || id === 'beret' ? 'grandmother' : 'woman')
const bodyOf = (batch: Batch, id: string) => batch.bodies[1 + figures().findIndex((f) => f.id === id)]

/** World points of the first instance, from the same matrices the vertex shader reads. */
function points({ mesh, palette }: Batch['bodies'][number]) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes
  const root = new T.Matrix4()
  mesh.getMatrixAt(0, root)
  const bones = Array.from({ length: 13 }, (_, j) => new T.Matrix4().fromArray(palette, 16 * j))
  const q = new T.Vector3()
  return Array.from({ length: position.count }, (_, i) => {
    const p = new T.Vector3()
    for (let k = 0; k < 2; k++) p.addScaledVector(q.fromBufferAttribute(position, i).applyMatrix4(bones[skinIndex.getComponent(i, k)]), skinWeight.getComponent(i, k))
    return p.applyMatrix4(root)
  })
}

it('has a figure for every officer and everyone who steps out against the chaser', () => {
  const ids = figures().map((f) => f.id)
  for (const id of [...officers, ...granny.looks]) {
    expect(ids).toContain(id)
    expect(content.obstacles.get(id)).toBeTruthy()
  }
})

it('stores sound meshes: people of real height, unit weights, indices in range', () => {
  for (const f of figures()) {
    const { position, skinWeight, skinIndex } = f.geometry.attributes
    f.geometry.computeBoundingBox()
    const { min, max } = f.geometry.boundingBox!
    expect(min.y).toBeCloseTo(0, 3)
    expect((max.y - min.y) * f.scale).toBeGreaterThan(1.55)
    expect((max.y - min.y) * f.scale).toBeLessThan(1.95)
    expect(f.pivots).toHaveLength(13)
    for (let i = 0; i < position.count; i++) {
      expect(skinWeight.getX(i) + skinWeight.getY(i)).toBeCloseTo(1, 2)
      expect(Math.max(skinIndex.getX(i), skinIndex.getY(i))).toBeLessThan(13)
    }
    expect(Math.max(...(f.geometry.index!.array as Uint16Array))).toBeLessThan(position.count)
    // The rest pose leaves every vertex where the file has it.
    const { skeleton } = peopleRig(f)
    skeleton.update()
    const m = new T.Matrix4()
    for (let j = 0; j < 13; j++) for (const [k, x] of m.fromArray(skeleton.boneMatrices!, j * 16).elements.entries()) expect(x).toBeCloseTo(k % 5 ? 0 : 1, 5)
  }
})

it('stands with the soles on the ground and draws each person in one call', () => {
  const batch = make()
  for (const { id } of figures()) {
    batch.begin()
    expect(batch.put(kindOf(id), 0, 0, 0, 0, NaN, 0, 0, 0, 0, 0, 0, 0, 0, id)).toBe(true)
    batch.end()
    const drawn = batch.bodies.filter((b) => b.mesh.count)
    expect(drawn).toEqual([bodyOf(batch, id)])
    expect(Array.isArray(drawn[0].mesh.material)).toBe(false)
    const low = Math.min(...points(drawn[0]).map((p) => p.y))
    expect(Math.abs(low)).toBeLessThan(0.025)
  }
  batch.dispose()
})

it('keeps the rows of different people apart in the shared palette', () => {
  const batch = make()
  batch.begin()
  batch.put('officer', 0, 0, 0, 0, NaN, 0, 0, 0, 0, 0, 0, 0, 0, 'navy')
  const before = bodyOf(batch, 'navy').palette.slice()
  batch.put('grandmother', 1, 0, 0, 0, 0.4, 0, 0, 0, 0, 1, 0, 0, 0, 'scarf')
  batch.end()
  expect(bodyOf(batch, 'navy').palette).toEqual(before)
  expect(new Set(batch.bodies.slice(1).map((b) => b.texture)).size).toBe(1)
  batch.dispose()
})

it('stays within the narrowest lane, bags and outstretched arms included', () => {
  const width = Math.min(...segments.all().map((s) => s.width))
  const batch = make()
  for (const { id } of figures()) {
    let extent = 0
    for (const side of [-1, 1]) {
      const item = { lane: side, obstacle: content.obstacles.get(id), z: 0, moves: [{ tick: 100, lane: 0 }] }
      for (let tick = 99; tick <= 110; tick++) {
        const { lane, slide, lean } = pose(item, tick)
        const x = (lane + slide) * width
        batch.begin()
        batch.put(kindOf(id), x, 0, 0, slide ? (side * Math.PI) / 2 : Math.PI, slide ? Math.abs(x - side * width) : NaN, 0, lean, 0, 0, officers.includes(id) ? 0 : 1, 0, 0, 1, id)
        batch.end()
        for (const p of points(bodyOf(batch, id))) extent = Math.max(extent, Math.abs(p.x - x))
      }
    }
    expect(extent, id).toBeLessThanOrEqual(width / 2)
  }
  batch.dispose()
})

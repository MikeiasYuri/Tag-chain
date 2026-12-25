// Where two sections meet: no hole in the scenery, no car and no walker through a wall (docs/visual/joints/plan.md).
import { expect, it } from 'vitest'
import * as T from 'three'
import { Route, length, sets } from '../src/routes'
import { ground, placeAt, places } from '../src/places'
import { frame, width } from '../src/path'
import { crossHalf, crossRoads, kerbCars, runScenery, scenery } from '../src/scenery'
import { endWalls, jogOffset, lineOf, mouth, pavementRoad, roadCar, roadCars, roadSeen, sideReach, walkAt } from '../src/visual/joints'
import { stairWidth, undergroundFixtures, undergroundKinds } from '../src/visual/underground'

/** Every ordered pair of section types that the sets really put next to each other, with one place where it happens. */
const pairs = new Map<string, { seed: number; set: string; at: number }>()
for (const set of sets.all())
  for (let seed = 0; seed < 12; seed++) {
    const r = new Route(seed, set.id)
    for (let i = 1; i < 190; i++) {
      const key = r.typeAt(i - 1).id + ' > ' + r.typeAt(i).id
      if (!pairs.has(key)) pairs.set(key, { seed, set: set.id, at: i })
    }
  }
/** Joints at street level. */
const open = [...pairs].filter(([, { seed, set, at }]) => {
  const r = new Route(seed, set)
  return lineOf(places.get(r.typeAt(at - 1).id), true) && lineOf(places.get(r.typeAt(at).id), false)
})
const texture = () => new T.Texture()
const look = { asphalt: texture(), facades: texture(), paving: texture(), normal: texture(), tiles: texture(), detail: async () => texture() } as never
await runScenery()
const road = () => ({ x: 0, d: 0, yaw: 0, travel: 0 })

it.each(['lite', 'medium'] as const)('%s: no hole between two sections, for every pair the sets can produce', (tier) => {
  expect(open.length).toBeGreaterThan(50)
  const from = new T.Vector3(), way = new T.Vector3(), ray = new T.Raycaster()
  const holes: string[] = []
  for (const [key, { seed, set, at }] of open) {
    const r = new Route(seed, set), scene = new T.Scene(), city = scenery(scene, r, tier, tier === 'lite' ? undefined : look)
    for (const back of [60, 40, 24, 14, 8, 3]) {
      const z = at * length - back
      r.focus(z)
      city.rebuild(z)
      scene.updateMatrixWorld(true)
      const path = frame(r, z), eye = path(0, z - 5.7), meshes: T.Object3D[] = []
      scene.traverse((n) => { if (n instanceof T.Mesh && !(n instanceof T.InstancedMesh)) meshes.push(n) })
      // Down the street the view ends in the fog (62 m): a cap across the corridor there, as wide as the street line.
      const far = z + 62, line = lineOf(places.get(r.typeAt(Math.floor(far / length)).id), false) ?? [8.5, 8.5]
      const corner = (x: number, y: number) => { const p = path(x, far); return [p.x, y, p.z] }
      const a = corner(-line[0], -20), b = corner(line[1], -20), c = corner(line[1], 40), d = corner(-line[0], 40)
      const cap = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3))
      meshes.push(new T.Mesh(cap, new T.MeshBasicMaterial({ side: T.DoubleSide })))
      from.set(eye.x, ground(r, z) + placeAt(r, z).eye, eye.z)
      // Eye level, over the widest view (landscape, 42 degrees either side).
      for (let deg = -42; deg <= 42; deg += 1.5) {
        const t = (deg * Math.PI) / 180
        way.set(Math.sin(t - eye.yaw), -0.0125, -Math.cos(t - eye.yaw)).normalize()
        ray.set(from, way)
        if (!ray.intersectObjects(meshes, false).length) holes.push(`${key} ${back} m ${deg}°`)
      }
    }
    city.dispose()
  }
  expect(holes).toEqual([])
}, 300000)

it('an end wall stands wherever the building line steps in, and nowhere else', () => {
  for (const [key, { seed, set, at }] of open) {
    const r = new Route(seed, set), walls = endWalls(r, at),
      a = lineOf(places.get(r.typeAt(at - 1).id), true)!, b = lineOf(places.get(r.typeAt(at).id), false)!
    for (const k of [0, 1]) {
      const w = walls.find((o) => o.side === (k ? 1 : -1))
      expect(!!w, key).toBe(b[k] < a[k])
      if (w) expect([w.from, w.to >= a[k]], key).toEqual([b[k], true])
    }
  }
})

it('the road beside the pavement: cars stay between the walls, on their side, apart, moving forward, and come and go unseen', () => {
  const [w, h] = [0.95, 2.2], out = road(), next = road()
  for (const index of [3, 8])
    for (let time = 0; time < 45; time += 1 / 15) {
      const all: [number, number, number][] = []
      for (const r of pavementRoad.keys())
        for (let k = 0; k < roadCars; k++) {
          roadCar(index, r, k, time, out)
          roadCar(index, r, k, time + 1 / 60, next)
          const fx = -Math.sin(out.yaw), fd = Math.cos(out.yaw)
          // Along its own front, no jump unless it is out of sight.
          const step = Math.hypot(next.x - out.x, next.d - out.d)
          if (step < 1) {
            expect((next.x - out.x) * fx + (next.d - out.d) * fd).toBeGreaterThan(0.995 * step)
            expect(step * 60).toBeGreaterThan(5.9)
            expect(step * 60).toBeLessThan(13.1)
          } else for (const p of [out, next]) for (const eye of [-40, -10, 10, 40, 75]) if (Math.abs(p.d - eye) > 14) expect(roadSeen(p.x, p.d, eye) && Math.abs(p.x) < 39).toBe(false)
          for (const e of [-1, 1]) for (const f of [-1, 1]) {
            const x = out.x + fx * h * f + fd * w * e, d = out.d + fd * h * f - fx * w * e
            // Runner's pavement, the footways across both road ends, and the far houses.
            expect(x).toBeLessThan(-3)
            expect(d).toBeGreaterThan(mouth.centre - mouth.half)
            expect(d).toBeLessThan(length - mouth.centre + mouth.half)
            if (x < -14) expect(d < mouth.centre + mouth.half || d > length - mouth.centre - mouth.half).toBe(true)
          }
          all.push([out.x, out.d, r])
        }
      for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++)
        expect(Math.hypot(all[a][0] - all[b][0], all[a][1] - all[b][1])).toBeGreaterThan(all[a][2] === all[b][2] ? 8 : 3.9)
    }
  expect(sideReach).toBeGreaterThan(40)
})

it('walkers and joggers stay inside the building line, off kerb cars and furniture, and out of the lanes', () => {
  const half = 0.22,
    bad: string[] = []
  for (const [key, { seed, set, at }] of open) {
    const r = new Route(seed, set)
    r.focus(at * length)
    for (let d = (at - 1) * length + 0.05; d < (at + 1) * length; d += 0.2) {
      const i = Math.floor(d / length), l = d - i * length, id = r.typeAt(i).id, p = places.get(id)
      for (const side of [-1, 1]) {
        const k = side < 0 ? 0 : 1, walk = walkAt(r, d, side)
        for (const x of [walk, walk + jogOffset(walk)]) {
          const check = (ok: boolean, what: string) => ok || bad.push(`${key}: ${what}, ${id} ${side} at ${l.toFixed(1)} x ${x.toFixed(2)}`)
          const stair = undergroundKinds.includes(id) && (l < 8 || l > length - 8)
          check(x + half < (stair ? stairWidth(id) : p.walls[k]), 'wall')
          // The pavement's kerb with its bollards, the courtyard's gate passages.
          if (id === 'pavement' && side < 0 && l > 3.3 && l < length - 3.3) check(x + half < (2.86), 'wall')
          if (id === 'courtyard' && (l < 1.5 || l > length - 1.5)) check(x + half < (3.75), 'wall')
          if (id === 'park') check(x + half < (5.3), 'wall')
          for (const c of kerbCars(r.at(i))) if (Math.sign(c.x) === side && Math.abs(c.d - d) < 2.2) check(Math.abs(x - 4.6) > 0.9 + half, 'body')
          for (const f of undergroundFixtures(id, i)) if (Math.sign(f.x) === side && Math.abs(f.d - l) < f.l / 2) check(Math.abs(x - Math.abs(f.x)) > f.w / 2 + half, 'body')
          // Clear of a runner in the outer lane; the park's wide lanes meet narrower gates and stairs.
          if (id !== 'park' && r.typeAt(i - 1).id !== 'park') check(x > width(r, d) + 0.5, 'body')
        }
        // One continuous line, also over the joint.
        if (Math.abs(walkAt(r, d + 0.1, side) - walk) > 0.25) bad.push(`${key}: jump at ${l.toFixed(1)} ${side}`)
      }
    }
  }
  expect(bad).toEqual([])
})

it('cross roads and van streets open well inside their own section, never into a joint', () => {
  for (const set of ['city-1', 'city-5', 'city-8'])
    for (let seed = 0; seed < 6; seed++) {
      const r = new Route(seed, set)
      for (let i = 1; i < 80; i++) {
        r.focus(i * length)
        const s = r.at(i)
        if (s.type.id !== 'crossing' && s.type.id !== 'turn') continue
        for (const zc of crossRoads(s)) {
          expect(zc - crossHalf - 3.2).toBeGreaterThanOrEqual(i * length)
          expect(zc + crossHalf + 3.2).toBeLessThanOrEqual((i + 1) * length)
        }
      }
    }
})

// One sun, night fog and shadow, and smoother section changes (docs/visual/graphics-top3/report.md).
import { expect, it } from 'vitest'
import * as T from 'three'
import { Route, current, length } from '../src/routes'
import { scenery } from '../src/scenery'
import type { StreetLook } from '../src/look'
import { sunAt } from '../src/skins/atmosphere'
import { followHeroes, mood } from '../src/visual/light'
import { day } from '../src/visual/daytime'
import { cullable, cullScene } from '../src/visual/cull'

const look = { asphalt: new T.Texture(), paving: new T.Texture(), facades: new T.Texture(), detail: async () => new T.Texture() } as unknown as StreetLook
/** Everything the scenery puts on screen: each mesh's corners, each instanced mesh's live matrices and colours. */
function picture(scene: T.Scene) {
  const out: number[][] = []
  scene.traverse((n) => {
    if (n instanceof T.InstancedMesh) {
      out.push([n.count, ...n.instanceMatrix.array.slice(0, n.count * 16), ...(n.instanceColor?.array.slice(0, n.count * 3) ?? [])])
    } else if (n instanceof T.Mesh) {
      const g = n.geometry as T.BufferGeometry
      out.push([...g.getAttribute('position').array, ...g.getAttribute('color').array])
    }
  })
  return out
}
function world(seed: number, tier: 'lite' | 'medium') {
  const scene = new T.Scene(),
    route = new Route(seed, current)
  return { scene, route, city: scenery(scene, route, tier, tier === 'lite' ? undefined : look) }
}

it.each(['lite', 'medium'] as const)('%s: scenery made a piece per frame ends up the same as scenery made at once, bends included', (tier) => {
  const live = world(50, tier)
  live.city.rebuild(0)
  let bends = 0,
    checked = 0
  for (let z = 0; z < 14 * length; z += 0.3) {
    live.route.focus(z)
    live.city.follow(z)
    const into = z % (length / 2)
    // Just after a section starts or a path flip (half a section in), and at rest.
    const flipped = z % length > length / 2 && into < 0.3
    if (flipped && live.route.slots.some((s) => s.turn)) bends++
    if (!flipped && !(into > 30 && into < 30.3)) continue
    const once = world(50, tier)
    once.route.focus(z)
    once.city.rebuild(z)
    checked++
    // The lamp glow keeps the heads nearest to where it was committed, so it is compared by the other meshes only.
    for (const w of [live, once]) w.scene.getObjectByName('lamp-glow')?.removeFromParent()
    expect(picture(live.scene)).toEqual(picture(once.scene))
  }
  expect(bends).toBeGreaterThan(0)
  expect(checked).toBeGreaterThan(20)
})

it('spreads a new section over several frames and keeps the old scenery up meanwhile', () => {
  const { scene, route, city } = world(50, 'medium')
  city.rebuild(0)
  const before = picture(scene)
  let frames = 0
  route.focus(length)
  do {
    city.follow(length + frames * 0.2)
    frames++
  } while (frames < 60 && JSON.stringify(picture(scene)) === JSON.stringify(before))
  expect(frames).toBeGreaterThan(4)
  expect(frames).toBeLessThan(20)
})

it('remembers section types without changing them, in any order of asking', () => {
  for (const set of ['city-3', current])
    for (const seed of [1, 7, 50]) {
      const a = new Route(seed, set),
        b = new Route(seed, set)
      const up = Array.from({ length: 200 }, (_, i) => a.typeAt(i).id)
      const down = Array.from({ length: 200 }, (_, i) => b.typeAt(199 - i).id).reverse()
      expect(down).toEqual(up)
      expect(up.map((_, i) => a.typeAt(i).id)).toEqual(up)
    }
})

it('has one sun, high enough to leave part of the road in sunlight', () => {
  expect(mood.sun.angleTo(sunAt)).toBeCloseTo(0, 6)
  // The tallest left-hand roof (20 m at x = -8.5) shades the road only up to this x; the road ends at 5.6.
  expect(-8.5 + (20 * -sunAt.x) / sunAt.y).toBeLessThan(4)
})

it('casts no hero shadow without a sun and draws it anew when the sun is back', () => {
  const scene = new T.Scene(),
    sun = new T.DirectionalLight(),
    renderer = { shadowMap: {} }
  scene.add(sun, new T.HemisphereLight())
  const [a, b] = [new T.Group(), new T.Group()]
  const release = [followHeroes(a), followHeroes(b)]
  scene.add(a, b)
  const camera = new T.PerspectiveCamera()
  const draw = () => {
    sun.shadow.needsUpdate = false
    ;(scene.onBeforeRender as (...args: unknown[]) => void)(renderer, scene, camera)
    ;(scene.onAfterRender as (...args: unknown[]) => void)(renderer, scene, camera)
    return sun.shadow.needsUpdate
  }
  try {
    draw()
    sun.shadow.map = new T.WebGLRenderTarget(1, 1) as typeof sun.shadow.map
    day.direct = 0
    a.position.x = 1
    a.updateMatrixWorld()
    expect(draw()).toBe(false)
    expect(sun.shadow.intensity).toBe(0)
    expect(sun.castShadow).toBe(true)
    day.direct = 1
    expect(draw()).toBe(true)
    expect(sun.shadow.intensity).toBeCloseTo(0.78)
    expect(draw()).toBe(false)
  } finally {
    day.direct = 1
    void release
  }
})

it('uploads only the filled instances when all of them are in view', () => {
  const scene = new T.Scene(),
    mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 100)
  scene.add(mesh)
  cullable([mesh])
  cullScene(scene)
  const camera = new T.PerspectiveCamera()
  mesh.count = 0
  for (let i = 0; i < 3; i++) mesh.setMatrixAt(mesh.count++, new T.Matrix4().makeTranslation(i - 1, 0, -10))
  mesh.instanceMatrix.needsUpdate = true
  scene.updateMatrixWorld()
  ;(scene.onBeforeRender as (...args: unknown[]) => void)({}, scene, camera)
  expect(mesh.count).toBe(3)
  expect(mesh.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 48 }])
})

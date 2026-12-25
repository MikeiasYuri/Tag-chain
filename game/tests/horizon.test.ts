// The end of the street and the panel houses (docs/visual/horizon/plan.md).
import { expect, it } from 'vitest'
import * as T from 'three'
import { Route, length } from '../src/routes'
import { bendAt, bendStart, frame, passed } from '../src/path'
import { scenery, veilFade, viewFar, viewGain, viewMax } from '../src/scenery'
import { skyline } from '../src/skins/atmosphere'
import { panel, panelWall } from '../src/visual/panel'

const texture = () => new T.Texture()
const look = { asphalt: texture(), facades: texture(), paving: texture(), normal: texture(), tiles: texture(), detail: async () => texture() } as never
const follow = 5.7

it('the camera sees a whole section ahead and never past the end of the built scenery', () => {
  expect(viewFar).toBeGreaterThan(length + follow - 1)
  expect(viewFar).toBeLessThan(length + follow)
  // Houses across the street are fully faded in before the end of the view and never cut by it.
  expect(veilFade[0]).toBeGreaterThan(veilFade[1])
  expect(veilFade[1]).toBeGreaterThan(0)
})

it('the skyline painting lies at the far limit, so it cannot cover a house behind its cards', () => {
  const seen: T.Material[] = []
  skyline(texture(), true).traverse((n) => { if (n instanceof T.Mesh) seen.push(n.material as T.Material) })
  expect(seen.length).toBeGreaterThan(0)
  // Opaque queue, after the solid scenery (0) that hides it and before the houses that fade into it (0.5).
  for (const m of seen) expect(m.transparent).toBe(false)
  skyline(texture(), true).traverse((n) => { if (n instanceof T.Mesh) {
    expect(n.renderOrder).toBeGreaterThan(0)
    expect(n.renderOrder).toBeLessThan(0.5)
    const material = n.material as T.Material, shader = { uniforms: {}, vertexShader: T.ShaderLib.basic.vertexShader, fragmentShader: T.ShaderLib.basic.fragmentShader }
    material.onBeforeCompile(shader as never, undefined as never)
    expect(material.depthTest).toBe(true)
    expect(shader.vertexShader).toContain('gl_Position.z=gl_Position.w')
  } })
})

it('the house at the far end of the yard is in view from the first metre', () => {
  const r = new Route(3, 'city-8')
  let at = 1
  while (r.typeAt(at).id !== 'courtyard') at++
  const scene = new T.Scene(), city = scenery(scene, r, 'medium', look)
  for (const into of [1, 10, 21, 40]) {
    const z = at * length + into
    r.focus(z)
    city.rebuild(z)
    scene.updateMatrixWorld(true)
    const path = frame(r, z), eye = path(0, z - follow), end = path(0, (at + 1) * length + 1)
    const from = new T.Vector3(eye.x, 10, eye.z), way = new T.Vector3(end.x, 10, end.z).sub(from).normalize()
    const walls: T.Object3D[] = []
    scene.traverse((n) => { if (n instanceof T.Mesh && !(n instanceof T.InstancedMesh)) walls.push(n) })
    const hit = new T.Raycaster(from, way, 7, viewFar).intersectObjects(walls, false)[0]
    expect(hit, `${into} m into the yard`).toBeDefined()
    expect(Math.abs(hit!.distance - (length - into + follow - 0.5))).toBeLessThan(2)
  }
  city.dispose()
})

it('panel houses have whole 3 m storeys and join without a seam', () => {
  expect(panel.uv.every((n) => n > 0 && n < 1)).toBe(true)
  for (const span of [12, 17, 36, 48]) {
    const top = 22, wall = panelWall(span, top)
    expect(wall.reduce((sum, p) => sum + (p.b - p.a) * (p.y1 - p.y0), 0)).toBeCloseTo(span * (top - panel.ground))
    for (const p of wall) {
      const storeys = (p.y1 - p.y0) / panel.storey
      expect(storeys).toBeCloseTo(Math.round(storeys))
      expect(Math.abs(p.uv[3] - p.uv[1]) / (panel.uv[3] - panel.uv[1])).toBeCloseTo(storeys / 2)
      expect((p.b - p.a) / panel.bay).toBeGreaterThan(0.7)
      expect((p.b - p.a) / panel.bay).toBeLessThan(1.5)
      // The next piece along starts at the picture's edge where this one ended.
      const next = wall.find((q) => q.y0 === p.y0 && Math.abs(q.a - p.b) < 1e-6)
      if (next) expect(next.uv[0]).toBe(p.uv[2])
    }
  }
})

/** Distances of a run over `sections` sections, half a metre apart, with a fresh route. */
function* run(route: Route, sections: number) {
  for (let z = 0; z < sections * length; z += 0.5) {
    route.focus(z)
    yield z
  }
}
it('a bend ahead shapes the path as soon as its section is next, and changes nothing before the bend', () => {
  let ahead = 0
  for (const seed of [1, 2, 3]) {
    const r = new Route(seed, 'city-10')
    for (const z of run(r, 60)) {
      const c = Math.floor(z / length), bend = bendAt(r, z)
      if (r.at(c).turn) expect(bend).toBe(c)
      else if (r.at(c + 1).turn && !(r.at(c - 1).turn && z - c * length < passed)) {
        expect(bend).toBe(c + 1)
        ahead++
        const p = frame(r, z)(2, bendStart(c + 1) - 0.1)
        expect([p.x, p.z, p.yaw]).toEqual([2, -(bendStart(c + 1) - 0.1), 0])
      }
    }
  }
  expect(ahead).toBeGreaterThan(1000)
})

it('the view grows steadily, stays inside what is built and bent, and reaches the outer wall of a bend early', () => {
  const r = new Route(1, 'city-10'), city = scenery(new T.Scene(), r, 'lite')
  city.rebuild(0)
  let last = city.look(-follow), longest = 0, bends = 0
  for (const z of run(r, 40)) {
    city.follow(z)
    const far = city.look(z - follow), c = Math.floor(z / length)
    expect(far).toBeGreaterThanOrEqual(viewFar)
    expect(far).toBeLessThanOrEqual(viewMax)
    expect(far - last).toBeLessThanOrEqual(0.5 * viewGain + 1e-6)
    // Past the shortest view nothing unbuilt is ever looked at.
    if (far > viewFar) expect(z - follow + far).toBeLessThan((c + 2) * length)
    last = far
    longest = Math.max(longest, far)
    // 30 m into the section before a bend the view covers the bend's outer wall, 125 m before its middle.
    if (z - c * length === 30 && r.at(c + 1).turn && !r.at(c - 1).turn) {
      bends++
      expect(z - follow + far).toBeGreaterThan(bendStart(c + 1) + 45)
    }
  }
  expect(longest).toBeGreaterThan(170)
  expect(bends).toBeGreaterThan(2)
  city.dispose()
})

it('the skyline painting looks the same along both axes, so the path frame can turn back after a bend unseen', () => {
  const mesh = skyline(texture(), true), p = mesh.geometry.getAttribute('position'), t = mesh.geometry.getAttribute('uv')
  const corners = (turn: boolean) => Array.from({ length: p.count }, (_, i) => {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    return [...(turn ? [z, y, -x] : [x, y, z]), t.getX(i), t.getY(i)].map((n) => (n + 0).toFixed(3).replace('-0.000', '0.000')).join()
  }).sort()
  expect(corners(true)).toEqual(corners(false))
})

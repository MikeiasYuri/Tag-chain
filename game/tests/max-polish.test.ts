import { expect, it, vi } from 'vitest'
import * as T from 'three'
import { options } from '../src/tier'
import { fitSun, followHeroes, stage } from '../src/visual/light'
import { hairMaterial } from '../src/visual/mh'
import { sedan, vehicleMaterial } from '../src/visual/vehicles'

it('requests a multisampled drawing buffer only on Max', () => {
  expect((['lite', 'medium', 'max'] as const).map(t => options(t, 1).antialias)).toEqual([false, false, true])
})

it('keeps hero hair single-sided, depth writing and free of a second texture', () => {
  const map = new T.Texture()
  for (const tier of ['medium', 'max'] as const) {
    for (const name of ['mh-runner', 'mh-chaser', 'mh-grandmother', 'mh-woman'] as const) {
      const hair = hairMaterial(map, tier, name)
      const smooth = tier === 'max' && (name === 'mh-runner' || name === 'mh-chaser')
      expect(hair.alphaToCoverage).toBe(smooth)
      expect(hair.alphaTest).toBe(smooth ? 0.4 : 0.5)
      expect(hair.side).toBe(T.FrontSide)
      expect(hair.depthWrite).toBe(true)
      expect(hair.transparent).toBe(false)
      expect(hair.normalMap).toBeNull()
      hair.dispose()
    }
  }
  map.dispose()
})

it('fits both actors including jumps on a bend and tightens again at contact', () => {
  const sun = new T.DirectionalLight(), direction = new T.Vector3(7, 12, 5).normalize()
  const a = new T.Vector3(201, 0, -180), b = new T.Vector3(194, 2, -189)
  fitSun(sun, direction, a, b)
  const camera = sun.shadow.camera
  expect(camera.right).toBeLessThan(20)
  expect(camera.left).toBe(-camera.right)
  expect(camera.top).toBe(camera.right)
  sun.shadow.updateMatrices(sun)
  for (const actor of [a, b]) for (const h of [0, 2]) {
    const p = actor.clone()
    p.y += h
    expect(p.project(camera).toArray().every(n => Math.abs(n) < 1)).toBe(true)
  }
  fitSun(sun, direction, a, a)
  expect(camera.right).toBe(5)
  expect(sun.target.position.distanceTo(a)).toBeLessThan(0.02)
})

it('applies live contrast once, follows the visible actor, and releases the shared shadow', () => {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera()
  const sun = new T.DirectionalLight(0xfff0da, 2.6), fill = new T.HemisphereLight(0xfffaff, 0xe5dbc6, 1.45)
  const renderer = { shadowMap: { enabled: false } } as T.WebGLRenderer
  const road = new T.Mesh(new T.PlaneGeometry(), new T.MeshPhongMaterial())
  scene.add(sun, fill, new T.Group().add(road))
  scene.fog = new T.Fog(0xffffff, 22, 104)
  const a = new T.Group(), b = new T.Group()
  const first = followHeroes(a), second = followHeroes(b)
  a.position.z = 100
  b.visible = false
  scene.add(a, b)
  const original = sun.color.clone()
  for (let i = 0; i < 2; i++) {
    Reflect.apply(scene.onBeforeRender, scene, [renderer, scene, camera, null])
    expect(renderer.shadowMap.enabled).toBe(true)
    expect(sun.shadow.bias).toBeCloseTo(-0.00022, 6)
    expect(sun.shadow.normalBias).toBeLessThan(0.05)
    expect(sun.shadow.radius).toBeGreaterThan(1)
    expect(road.receiveShadow).toBe(true)
    expect(sun.target.position.z).toBe(100)
    expect(sun.intensity).toBeCloseTo(2.912)
    expect(sun.color.b).toBeLessThan(original.b)
    expect(fill.intensity).toBeLessThan(1.45)
    expect(scene.fog.far).toBeGreaterThan(104)
    Reflect.apply(scene.onAfterRender, scene, [renderer, scene, camera])
    expect([sun.intensity, fill.intensity, scene.fog.far]).toEqual([2.6, 1.45, 104])
    expect(sun.color).toEqual(original)
  }
  const dispose = vi.spyOn(sun.shadow, 'dispose')
  first()
  second()
  expect(dispose).toHaveBeenCalledTimes(1)
  expect(sun.castShadow).toBe(false)
  road.geometry.dispose()
  road.material.dispose()
})

it('keeps medium paint standard and separates Max paint and glass highlights', () => {
  const look = sedan(true, 0x993311, 2).look!
  const medium = vehicleMaterial(look, 'medium')
  expect(medium).not.toBeInstanceOf(T.MeshPhysicalMaterial)
  expect(medium.envMapIntensity).toBe(1.25)
  medium.dispose()
  for (const glass of [false, true]) {
    const paint = vehicleMaterial(look, 'max', glass)
    expect(paint).toBeInstanceOf(T.MeshPhysicalMaterial)
    expect(paint).toMatchObject({ clearcoat: 1, clearcoatRoughness: 0.085, envMapIntensity: 1.48, transparent: glass })
    const shader = { ...T.ShaderLib.physical, uniforms: {} } as Parameters<T.Material['onBeforeCompile']>[0]
    paint.onBeforeCompile(shader, {} as T.WebGLRenderer)
    expect(shader.fragmentShader).toContain('0.25 * vgPaint')
    expect(shader.fragmentShader).toContain('0.075, vgGlass')
    expect(shader.fragmentShader).toContain('if (!lens) fr = 0.16')
    paint.dispose()
  }
})

it('preserves the medium preview and increases contrast only on Max', async () => {
  const atmosphere = await import('../src/skins/atmosphere')
  const env = vi.spyOn(atmosphere, 'environment').mockImplementation(() => new T.WebGLRenderTarget(1, 1))
  try {
    for (const tier of ['medium', 'max'] as const) {
      const scene = new T.Scene()
      const rig = stage(scene, { shadowMap: {} } as T.WebGLRenderer, tier)
      const fill = scene.children.find(n => n instanceof T.HemisphereLight)
      expect(rig.sun.intensity).toBe(tier === 'max' ? 3.02 : 2.7)
      expect(fill?.intensity).toBe(tier === 'max' ? 1.26 : 1.35)
      expect(scene.fog).toMatchObject({ density: tier === 'max' ? 0.0105 : 0.011 })
      rig.dispose()
    }
  } finally {
    env.mockRestore()
  }
})

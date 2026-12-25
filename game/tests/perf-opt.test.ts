import * as T from 'three'
import { followHeroes } from '../src/visual/light'
import { expect, it } from 'vitest'
import { Gait, skeleton, styles, traits } from '../src/visual/gait'
import { CAMO, camoPixels, decode } from '../src/visual/mh'

const files = import.meta.glob<string>('../src/visual/humans/mh-runner.bin', { query: '?inline', import: 'default', eager: true })

const bytes = Uint8Array.from(atob(Object.values(files)[0].split(',')[1]), c => c.charCodeAt(0))
const specs = decode(bytes.buffer).header.bones
function rig() {
  const { bones } = skeleton(specs)
  return { bones, gait: new Gait(bones, styles.runner, 1) }
}

it('preserves every uniform texel at the default size and a smaller size', async () => {
  for (const [n, digest] of [
    [96, 'ab5060c1fdfd4f47f06342bd0a0fef1b0732a57ef696bd71e2df45fb2c6e7f19'],
    [CAMO, 'edd0e94e054b47c38e0e260ed29aae63460ed60e2dbd60d570c7e59c992c137f'],
  ] as const) {
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', camoPixels(n)))
    expect(Array.from(bytes, v => v.toString(16).padStart(2, '0')).join('')).toBe(digest)
  }
})

it('matches freshly tuned bones after changing speed and switching between running and walking', () => {
  const cached = rig(), walk = traits(11)
  for (const [speed, walking] of [[11, false], [1.3, true], [1.7, true], [7, false], [11, false]] as const) {
    for (const phase of [0.2, 1.6, 3.2, 4.8, 6.1]) {
      const fresh = rig()
      for (const { gait } of [cached, fresh]) {
        gait.relax()
        if (walking) gait.walk(phase, speed, walk)
        else gait.run(phase, speed)
      }
      for (let i = 0; i < fresh.bones.length; i++) {
        expect(cached.bones[i].position.equals(fresh.bones[i].position)).toBe(true)
        expect(cached.bones[i].quaternion.equals(fresh.bones[i].quaternion)).toBe(true)
      }
    }
  }
})

it('reuses a shadow only for an unchanged pair, invalidating on pose, movement, layers and visibility', () => {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera()
  const sun = new T.DirectionalLight(), renderer = { shadowMap: {} }
  const a = new T.Group(), b = new T.Group(), bone = new T.Bone()
  const releaseA = followHeroes(a), releaseB = followHeroes(b)
  a.add(bone)
  scene.add(sun, new T.HemisphereLight(), a, b)
  function draw() {
    scene.updateMatrixWorld()
    Reflect.apply(scene.onBeforeRender, scene, [renderer, scene, camera, null])
    const redraw = sun.shadow.autoUpdate || sun.shadow.needsUpdate
    sun.shadow.map ??= new T.WebGLRenderTarget(1, 1)
    sun.shadow.needsUpdate = false
    Reflect.apply(scene.onAfterRender, scene, [renderer, scene, camera])
    return redraw
  }
  expect(draw()).toBe(true)
  camera.position.z++
  expect(draw()).toBe(false)
  for (const change of [
    () => bone.rotation.x += 0.000001,
    () => a.position.z++,
    () => b.visible = false,
    () => b.visible = true,
    () => a.layers.set(1),
    () => camera.layers.enable(1),
  ]) {
    change()
    expect(draw()).toBe(true)
    expect(draw()).toBe(false)
  }
  releaseA()
  releaseB()
  expect(sun.shadow.autoUpdate).toBe(true)
})

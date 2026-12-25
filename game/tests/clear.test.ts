// The clear view of the player's own figure: which surface points are drawn see-through, and on which materials.
import { expect, it } from 'vitest'
import * as T from 'three'
import { clearAt, clearFor, kept, left, seeThrough } from '../src/visual/clear'

/** The chase camera's place behind a runner at the origin, who runs towards -z. */
function chase() {
  const camera = new T.PerspectiveCamera(65, 0.5, 0.05, 100)
  camera.position.set(0, 3.05, 5.7)
  camera.lookAt(0, 1.03, -3.7)
  camera.updateMatrixWorld()
  return camera
}
const share = (camera: T.Camera, x: number, y: number, z: number) => kept(new T.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse))

it('clears only what stands between the camera and the figure', () => {
  const camera = chase()
  clearFor(new T.Vector3(), camera)
  // An officer passed 2.5 m ago, in the way: head and chest over the runner's body.
  expect(share(camera, 0, 1.7, 2.5)).toBeCloseTo(left)
  // The runner's own figure, someone ahead, and someone at arm's length beside: solid.
  expect(share(camera, 0, 1, 0)).toBe(1)
  expect(share(camera, 0, 1.2, -4)).toBe(1)
  expect(share(camera, 0.6, 1.2, 0)).toBe(1)
  // Passed in the next lane: does not cover the figure.
  expect(share(camera, 1.7, 1.2, 2.5)).toBe(1)
})
it('is off on the title screen', () => {
  const camera = chase()
  clearFor(null, camera)
  expect(share(camera, 0, 1.7, 2.5)).toBe(1)
})
it('patches a material once, keeps its own shader code and gets its own program', () => {
  const plain = new T.MeshLambertMaterial(), own = new T.MeshLambertMaterial()
  own.onBeforeCompile = (s) => void (s.fragmentShader = '// own\n' + s.fragmentShader)
  const before = own.customProgramCacheKey()
  const keys = [seeThrough(plain), seeThrough(own)].map((m) => m.customProgramCacheKey())
  expect(new Set([...keys, before]).size).toBe(3)
  const shader = { uniforms: {} as Record<string, unknown>, vertexShader: '', fragmentShader: T.ShaderLib.lambert.fragmentShader }
  own.onBeforeCompile(shader as never, undefined as never)
  expect(shader.uniforms.clearAt).toBe(clearAt)
  expect(shader.fragmentShader).toContain('// own')
  expect(shader.fragmentShader.match(/discard;/g)).toHaveLength(1)
  expect((own as { defines?: object }).defines).toHaveProperty('CLEAR_VIEW')
})

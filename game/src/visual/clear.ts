import * as T from 'three'
import type { Defined } from './comic'

/**
 * A clear view of the player's own figure (view only). A person the player has just passed stands between the chase
 * camera and the figure for a moment; what covers it is drawn see-through, as a fine screen of dots. Nothing is sorted
 * or blended, so instanced people need no extra draw call, texture or per-person data. People beside the figure or in
 * front of it stay solid.
 */

/** Middle of the player's figure in camera space; w is 1 in a run, 0 (off) on the title screen. */
export const clearAt = { value: new T.Vector4() }
/** Half-size (m) of the cleared oval at the figure's distance, and how far (m) in front of it the clearing begins and is full. */
export const oval = { x: 0.7, y: 1.2, from: 0.55, full: 1.1 } as const
/** Share of the dots left where the view is clearest. */
export const left = 0.22
/** Height of the figure's middle over the ground. */
const middle = 0.95
const point = new T.Vector3()

/** Follow the player's figure standing at `feet`; null switches the clearing off. Call once the camera is placed. */
export function clearFor(feet: T.Vector3 | null, camera: T.Camera) {
  if (!feet) return void clearAt.value.set(0, 0, -1, 0)
  camera.updateMatrixWorld()
  point.copy(feet)
  point.y += middle
  point.applyMatrix4(camera.matrixWorldInverse)
  clearAt.value.set(point.x, point.y, point.z, 1)
}

const smooth = (x: number, a: number, b: number) => T.MathUtils.smoothstep(x, a, b)
/** Share of a surface point (camera space) that stays drawn: the shader's own sum, for tests. */
export function kept(p: T.Vector3, at = clearAt.value) {
  const x = (p.x * (at.z / p.z) - at.x) / oval.x,
    y = (p.y * (at.z / p.z) - at.y) / oval.y
  return 1 - (1 - left) * at.w * smooth(p.z - at.z, oval.from, oval.full) * (1 - smooth(Math.hypot(x, y), 0.7, 1))
}

/** Shader declaration that `clearTest` needs. */
export const clearPars = 'uniform vec4 clearAt;\n'
/** Shader code that drops the see-through dots; `at` is an expression for the point in camera space. */
export const clearTest = (at: string) => `
#ifdef CLEAR_VIEW
{
  vec3 clearP = ${at};
  float clearIn = clearAt.w * smoothstep( ${oval.from.toFixed(2)}, ${oval.full.toFixed(2)}, clearP.z - clearAt.z );
  if ( clearIn > 0.0 ) {
    vec2 clearQ = ( clearP.xy * ( clearAt.z / clearP.z ) - clearAt.xy ) / vec2( ${oval.x.toFixed(2)}, ${oval.y.toFixed(2)} );
    float clearKeep = 1.0 - ${(1 - left).toFixed(2)} * clearIn * ( 1.0 - smoothstep( 0.7, 1.0, length( clearQ ) ) );
    if ( fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) > clearKeep ) discard;
  }
}
#endif
`
/** Let the player's figure show through a lit material. Comic outlines of its meshes follow by the define (ink.ts). */
export function seeThrough<M extends T.MeshLambertMaterial>(m: M) {
  const d = m as Defined
  d.defines = { ...d.defines, CLEAR_VIEW: '' }
  const setup = m.onBeforeCompile.bind(m)
  const key = m.customProgramCacheKey() + '-clear'
  m.customProgramCacheKey = () => key
  m.onBeforeCompile = (s, r) => {
    setup(s, r)
    s.uniforms.clearAt = clearAt
    const start = '#include <clipping_planes_fragment>'
    s.fragmentShader = clearPars + s.fragmentShader.replace(start, start + clearTest('-vViewPosition'))
  }
  return m
}

import * as T from 'three'
import type { Tier } from '../look'
import type { Actor } from '../simulation'
import { calmShare, ease, hash } from './speedfx'

/** Comic speed lines per tier: one draw call on each, fewer wedges on weaker phones. */
export const streakCount: Record<Tier, number> = { lite: 28, medium: 44, max: 64 }
/** Drawings per second: the lines are redrawn "on twos" like hand-drawn animation, not every frame. */
const redraw = 12
/** Gap (m) at which a chase starts to draw lines, and at which it draws them in full. */
const tight = { from: 5, full: 2 }

/**
 * Strength 0..1 of the lines for one state: a sprint or lunge draws them in full, a lane change a part, and
 * a tight chase grows them as the gap closes. A hit, a stumble or the end of the run draws none.
 */
export function streakTarget(a: Pick<Actor, 'dashT' | 'hit' | 'lean'>, gap: number, over: boolean) {
  if (over || a.hit) return 0
  const chase = 0.6 * Math.min(1, Math.max(0, (tight.from - gap) / (tight.from - tight.full)))
  return Math.max((a.dashT ?? 0) > 0 ? 1 : 0, chase, a.lean ? 0.45 : 0)
}

/**
 * Focus lines of a comic panel: wedges from the edge of the screen pointing at the runner, white with some in ink so
 * they read against a bright street and a dark tunnel alike. Drawn straight in screen space in one instanced call; the
 * wedges are placed in the vertex shader, so nothing is uploaded per frame but two numbers.
 */
export function streaks(count: number) {
  const geometry = new T.InstancedBufferGeometry()
  // One wedge: x across (-1..1), y along (0 the wide end off screen, 1 the tip).
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 1, 0], 3))
  const seed = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    seed[i * 2] = (i + 0.8 * hash(i, 1)) / count
    seed[i * 2 + 1] = hash(i, 2)
  }
  geometry.setAttribute('seed', new T.InstancedBufferAttribute(seed, 2))
  geometry.instanceCount = count
  const uniforms = { strength: { value: 0 }, beat: { value: 0 } }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `attribute vec2 seed;uniform float strength;uniform float beat;varying float vInk;
float rand(float k){return fract(sin(seed.x*91.7+seed.y*47.3+beat*13.1+k*7.7)*4375.85);}
void main(){
  float a=6.28318*(seed.x+.012*(rand(1.)-.5));
  vec2 out_=vec2(cos(a),sin(a));
  // Reach towards the middle: never past 0.62 of the way, so the runner and the road ahead stay clear.
  float tip=mix(1.25,.62+.34*rand(2.),strength);
  float wide=(.006+.03*rand(3.)*rand(3.))*(.4+.6*strength);
  vec2 p=mix(out_*1.5+vec2(-out_.y,out_.x)*position.x*wide*1.5,out_*tip,position.y);
  vInk=step(.72,seed.y);
  gl_Position=vec4(p,0.,1.);
}`,
    fragmentShader: `uniform float strength;varying float vInk;
void main(){gl_FragColor=vec4(mix(vec3(1.),vec3(.05,.03,.12),vInk),min(1.,strength*1.6)*mix(.9,.75,vInk));}`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'comic-streaks'
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 20
  let clock = 0,
    level = 0
  return {
    mesh,
    get level() {
      return level
    },
    /** Ease towards `target` (0..1) and redraw; `calm` (reduced motion) keeps a faint, still hint. */
    update(target: number, dt: number, calm: boolean) {
      // `ease` works in degrees of the FOV kick: the same attack and release, over its 0..8 range.
      level = ease(level * 8, target * (calm ? calmShare : 1) * 8, dt) / 8
      if (!calm) clock = (clock + Math.max(0, dt)) % 60
      uniforms.strength.value = level
      uniforms.beat.value = Math.floor(clock * redraw)
      // No draw call while nothing happens (its program is compiled with the scene's by the loading screen).
      mesh.visible = level > 0.02
    },
    dispose() {
      mesh.removeFromParent()
      geometry.dispose()
      material.dispose()
    },
  }
}

import * as T from 'three'
import { shade, receiver, facade, ground } from './street'
import type { StreetLook, Tier } from '../look'
import { day } from './daytime'
import { environment, skyDome, skyline, sunAt } from '../skins/atmosphere'

/** Late afternoon: warm sun from ahead-left, cool sky fill, warm haze. */
export const mood = {
  /** Direction towards the sun. */
  sun: sunAt.clone().normalize(),
  sunColor: 0xffe0b4,
  haze: 0xe9d6c0,
  skyFill: 0xe2e4ea,
  groundFill: 0xa99b8a,
}
/** Sky in linear light, brighter than white so it stays luminous after the filmic curve: warm horizon, blue zenith. */
const sky = (y: number) => new T.Color(1.75, 1.5, 1.22).lerp(new T.Color(0.36, 0.7, 1.55), Math.pow(Math.max(0, y), 0.38))
let graded = false
/**
 * Colour grade in three's custom tone-mapping slot (no extra pass): ACES filmic, cool shadows and warm
 * highlights, a soft S-curve. Replaces the v3 grade when installed first.
 */
export function installGrade() {
  if (graded) return
  graded = true
  T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    `vec3 CustomToneMapping( vec3 color ) {
      color = ACESFilmicToneMapping( color );
      float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
      color = mix( vec3( l ), color, 1.1 );
      color *= mix( vec3( 0.95, 0.99, 1.05 ), vec3( 1.06, 1.0, 0.92 ), smoothstep( 0.05, 0.6, l ) );
      color = clamp( color, 0.0, 1.0 );
      return mix( color, color * color * ( 3.0 - 2.0 * color ), 0.18 );
    }`,
  )
}
let fastShadow = false
/**
 * Replace three's one-tap shadow lookup with four taps blended by position inside the texel: smooth edges for
 * four texture reads a pixel, where the soft filter costs thirty-six. Used with BasicShadowMap.
 */
function installFastShadow() {
  if (fastShadow) return
  fastShadow = true
  const one = 'shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );'
  const chunk = T.ShaderChunk.shadowmap_pars_fragment
  const at = chunk.indexOf(one)
  if (at < 0 || chunk.indexOf(one, at + 1) >= 0) return
  T.ShaderChunk.shadowmap_pars_fragment = chunk.replace(
    one,
    `vec2 fastTexel = vec2( 1.0 ) / shadowMapSize;
      vec2 fastAt = shadowCoord.xy * shadowMapSize - 0.5;
      vec2 fastIn = fract( fastAt );
      vec2 fastUv = ( floor( fastAt ) + 0.5 ) * fastTexel;
      shadow = mix(
        mix( texture2DCompare( shadowMap, fastUv, shadowCoord.z ), texture2DCompare( shadowMap, fastUv + vec2( fastTexel.x, 0.0 ), shadowCoord.z ), fastIn.x ),
        mix( texture2DCompare( shadowMap, fastUv + vec2( 0.0, fastTexel.y ), shadowCoord.z ), texture2DCompare( shadowMap, fastUv + fastTexel, shadowCoord.z ), fastIn.x ),
        fastIn.y );`,
  )
}
/** Choose the shadow filter: soft (36 reads a pixel) or fast (4). Recompiles the scene's materials. */
export function shadowFilter(renderer: T.WebGLRenderer, scene: T.Scene, soft: boolean) {
  if (!soft) installFastShadow()
  renderer.shadowMap.type = soft ? T.PCFSoftShadowMap : T.BasicShadowMap
  scene.traverse((n) => {
    const m = (n as T.Mesh).material
    for (const one of Array.isArray(m) ? m : m ? [m] : []) one.needsUpdate = true
  })
}
/** Soft round patch for contact shadows, drawn once in code. */
export function blobTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31)
  r.addColorStop(0, 'rgba(255,255,255,0.75)')
  r.addColorStop(0.6, 'rgba(255,255,255,0.3)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(c)
}
/**
 * Reflections and ambient of the new look: a paler sky than the one on screen, so shade stays neutral instead of
 * blue, with the low sun in it. The slice puts it on the whole scene; the game gives it to the heroes only.
 */
export function reflections(renderer: T.WebGLRenderer) {
  const pale = (y: number) => sky(y).lerp(new T.Color(1.2, 1.2, 1.22), 0.55)
  return environment(renderer, pale, mood.sun.clone().multiplyScalar(12))
}
/**
 * Light rig of the new look. Photo tiers: tone-mapped output with the grade, a low sun whose street shade is
 * baked once into a ground texture (no shadow map per frame), sky and ground fill, a small prefiltered sky
 * for reflections, depth haze and the sky paintings. Lite: the flat lights and fog of today.
 */
export function stage(scene: T.Scene, renderer: T.WebGLRenderer, tier: Tier, skyMap?: T.Texture) {
  const photo = tier !== 'lite'
  const sun = new T.DirectionalLight(photo ? mood.sunColor : 0xfff3d9, tier === 'max' ? 3.02 : photo ? 2.7 : 2.1)
  scene.add(sun, sun.target)
  const extras: T.Object3D[] = []
  let baked: T.Texture | undefined
  let bakedTarget: T.WebGLRenderTarget | undefined
  let env: T.WebGLRenderTarget | undefined
  if (photo) {
    installGrade()
    renderer.toneMapping = T.CustomToneMapping
    renderer.toneMappingExposure = 1.0
    renderer.shadowMap.enabled = false
    shadowFilter(renderer, scene, false)
    sun.castShadow = true
    const size = tier === 'max' ? 2048 : 1024
    sun.shadow.mapSize.set(size, size)
    const cam = sun.shadow.camera
    cam.left = cam.bottom = -20
    cam.right = cam.top = 20
    cam.near = 1
    cam.far = 110
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.05
    scene.add(new T.HemisphereLight(mood.skyFill, mood.groundFill, tier === 'max' ? 1.26 : 1.35))
    env = reflections(renderer)
    scene.environment = env.texture
    scene.fog = new T.FogExp2(mood.haze, tier === 'max' ? 0.0105 : 0.011)
    const dome = skyDome(sky)
    dome.renderOrder = 100
    extras.push(dome)
    if (skyMap) extras.push(skyline(skyMap))
    scene.add(...extras)
  } else {
    scene.fog = new T.Fog(0xfff4db, 13, 62)
    scene.add(new T.HemisphereLight(0xfffaff, 0xffe6dc, 2.2))
  }
  return {
    sun,
    /** Keep the shadow box and the sky around the player; snap to shadow texels so edges do not swim. */
    follow(x: number, y: number, z: number, camera: T.Camera) {
      const step = 40 / sun.shadow.mapSize.x
      sun.target.position.set(Math.round(x / step) * step, y, Math.round(z / step) * step)
      sun.position.copy(sun.target.position).addScaledVector(photo ? mood.sun : new T.Vector3(-5, 9, 5).normalize(), 55)
      for (const e of extras) e.position.set(camera.position.x, e === extras[0] ? camera.position.y : 0, camera.position.z)
    },
    /**
     * Bake the shade of the static street once: draw the shadow map a single time, copy what the ground receives
     * into a top-down texture, then switch the shadow map off for good. No shadow map is drawn or read per frame.
     */
    bake(x: number, z: number, size: number) {
      if (!photo) return
      const cam = sun.shadow.camera
      cam.left = cam.bottom = -size * 0.75
      cam.right = cam.top = size * 0.75
      cam.far = 260
      cam.updateProjectionMatrix()
      sun.shadow.mapSize.set(2048, 2048)
      sun.target.position.set(x, 0, z)
      sun.position.copy(sun.target.position).addScaledVector(mood.sun, 130)
      sun.castShadow = true
      renderer.shadowMap.enabled = true
      const target = new T.WebGLRenderTarget(1024, 1024, { depthBuffer: true, format: T.RedFormat })
      const top = new T.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 9.2, 10.6)
      top.position.set(x, 10, z)
      top.up.set(0, 0, -1)
      top.lookAt(x, 0, z)
      const only = receiver()
      const before = {
        fog: scene.fog,
        background: scene.background,
        color: renderer.getClearColor(new T.Color()),
        alpha: renderer.getClearAlpha(),
      }
      scene.fog = null
      scene.background = null
      scene.overrideMaterial = only
      renderer.setClearColor(0xff0000, 1)
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene, top)
      renderer.setRenderTarget(null)
      renderer.setClearColor(before.color, before.alpha)
      scene.overrideMaterial = null
      scene.fog = before.fog
      scene.background = before.background
      only.dispose()
      sun.castShadow = false
      renderer.shadowMap.enabled = false
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      shade.map.value = baked = target.texture
      shade.box.value.set(x, z, 1 / size)
      bakedTarget = target
    },
    dispose() {
      bakedTarget?.dispose()
      if (baked) shade.reset()
      env?.dispose()
      sun.shadow.map?.dispose()
    },
  }
}
/**
 * Swap the unlit v3 street materials for lit ones so the street takes the sun, the shadow map and the dry
 * look: asphalt and paving share a bake, facade vertices carry their own light. Photo tiers only.
 */
export function relight(scene: T.Scene, look: StreetLook) {
  for (const tex of [look.asphalt, look.paving, look.facades]) if (tex) tex.anisotropy = 4
  const made = new Map<T.Material, T.Material>()
  const swap = (old: T.Material & { map?: T.Texture | null }) => {
    if (made.has(old)) return made.get(old)!
    let next: T.Material
    if (old.map && old.map === look.asphalt) next = ground(old.map, false)
    else if (old.map && old.map === look.paving) next = ground(old.map, true)
    else next = new T.MeshLambertMaterial({ map: old.map ?? null, vertexColors: true, side: T.DoubleSide })
    made.set(old, next)
    return next
  }
  scene.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    const m = node.material as T.Material & { map?: T.Texture | null }
    if (node instanceof T.InstancedMesh) node.castShadow = node.receiveShadow = true
    else if (m instanceof T.MeshBasicMaterial && m.vertexColors && !m.transparent) {
      if (m.map && m.map === look.facades) {
        node.material = facade(node.geometry, m.map, mood.sun)
        made.set(m, node.material)
      } else node.material = swap(m)
      node.receiveShadow = true
      node.castShadow = !!m.map && m.map === look.facades
    } else if (m instanceof T.MeshPhongMaterial || (m instanceof T.MeshLambertMaterial && m.vertexColors)) {
      if (m instanceof T.MeshPhongMaterial) node.material = swap(m)
      node.receiveShadow = true
    }
  })
  return () => made.forEach((m) => m.dispose())
}

/** Attach the baked street light without changing character or vehicle materials at source. */
export { streetShade } from './street'

/** Fit the two visible figures, including jumps and the shadow cast past their feet. */
export function fitSun(sun: T.DirectionalLight, direction: T.Vector3, a: T.Vector3, b: T.Vector3) {
  const box = sun.shadow.camera
  const half = Math.max(5, Math.ceil(a.distanceTo(b) * 0.5 + 3.5))
  if (box.right !== half || box.far !== 80) {
    box.left = box.bottom = -half
    box.right = box.top = half
    box.near = 0.5
    box.far = 80
    box.updateProjectionMatrix()
  }
  const step = (2 * half) / sun.shadow.mapSize.x
  const center = sun.target.position.lerpVectors(a, b, 0.5)
  center.x = Math.round(center.x / step) * step
  center.z = Math.round(center.z / step) * step
  sun.position.copy(center).addScaledVector(direction, 40)
  sun.target.updateMatrixWorld()
  sun.updateMatrixWorld()
}

// The live rig has two fixed skinned casters. A high-refresh display can draw one pose more than
// once, even as the camera moves. Compare the exact world matrices used by the depth pass.
// The renderer updates matrixWorld before the scene callback, but updates bone textures later.
function shadowChanges(pair: T.Object3D[]) {
  const sources: T.Object3D[] = []
  for (const root of pair) root.traverse(n => {
    if (n instanceof T.Bone || n instanceof T.SkinnedMesh || n === root) sources.push(n)
  })
  const matrices = sources.map(() => new T.Matrix4())
  const visibility = new Uint8Array(sources.length)
  return (camera: T.Camera) => {
    let changed = false
    for (let i = 0; i < sources.length; i++) {
      const n = sources[i]
      const visible = Number(n.visible && n.layers.test(camera.layers))
      if (visibility[i] !== visible || !matrices[i].equals(n.matrixWorld)) {
        visibility[i] = visible
        matrices[i].copy(n.matrixWorld)
        changed = true
      }
    }
    return changed
  }
}

/** Darkness of the heroes' cast shadow in full sun. */
const shadowStrength = 0.78
// A scene owns one rig. The live street rebuilds its floor meshes when the route advances.
const pairs = new WeakMap<T.Scene, T.Object3D[]>()
/** Bind only the live Max pair. Keep the street tiles and restrict dynamic casters to the two skinned meshes. */
export function followHeroes(root: T.Object3D) {
  let release: (() => void) | undefined
  function added() {
    const scene = root.parent
    if (!(scene instanceof T.Scene)) return
    const pair = pairs.get(scene) ?? []
    pairs.set(scene, pair)
    pair.push(root)
    if (pair.length !== 2) return
    const sun = scene.children.find((n): n is T.DirectionalLight => n instanceof T.DirectionalLight)
    const fill = scene.children.find((n): n is T.HemisphereLight => n instanceof T.HemisphereLight)
    if (!sun || !fill) return
    const direction = sun.position.clone().normalize()
    const before = scene.onBeforeRender, after = scene.onAfterRender
    const colour = new T.Color(), warmth = new T.Color(1, 0.98, 0.95)
    const fog = scene.fog instanceof T.Fog ? scene.fog : undefined
    let key = 0, ambient = 0, far = 0, lit = false
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.bias = -0.00022
    sun.shadow.normalBias = 0.018
    sun.shadow.radius = 2.4
    sun.shadow.intensity = shadowStrength
    sun.castShadow = true
    const changed = shadowChanges(pair)
    sun.shadow.autoUpdate = false
    scene.onBeforeRender = function (...args) {
      before.apply(this, args)
      const renderer = args[0]
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFShadowMap
      const [a, b] = pair
      // No sun after sunset or underground: no cast shadow, and no shadow pass (the light then stands for the lamps).
      // `castShadow` stays on, so no material is compiled again.
      const strength = Math.min(1, day.direct / 0.4)
      sun.shadow.intensity = shadowStrength * strength
      const moved = strength > 0 && changed(args[2])
      if (moved || !sun.shadow.map || (strength > 0 && !lit)) sun.shadow.needsUpdate = true
      lit = strength > 0
      fitSun(sun, direction, a.visible ? a.position : b.position, b.visible ? b.position : a.position)
      // Max road and paving use Phong. No other objects need to join the shadow pass.
      for (const group of scene.children) if (group instanceof T.Group)
        for (const n of group.children) if (n instanceof T.Mesh && n.material instanceof T.MeshPhongMaterial)
          n.receiveShadow = true
      // The game has already applied time, weather and indoor lighting. Preserve those inputs.
      key = sun.intensity
      ambient = fill.intensity
      colour.copy(sun.color)
      sun.intensity *= 1.12
      sun.color.multiply(warmth)
      fill.intensity *= 0.93
      if (fog) {
        far = fog.far
        fog.far *= 1.04
      }
    }
    scene.onAfterRender = function (...args) {
      sun.intensity = key
      sun.color.copy(colour)
      fill.intensity = ambient
      if (fog) fog.far = far
      after.apply(this, args)
    }
    release = () => {
      scene.onBeforeRender = before
      scene.onAfterRender = after
      sun.shadow.autoUpdate = true
      sun.shadow.dispose()
      sun.castShadow = false
      pairs.delete(scene)
    }
  }
  root.addEventListener('added', added)
  return () => {
    root.removeEventListener('added', added)
    release?.()
  }
}

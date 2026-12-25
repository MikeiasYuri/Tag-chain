import { panel } from './panel'
import type * as T from 'three'
import { day } from './daytime'

/**
 * The city after sunset, in the shaders of materials the photo tiers already draw (no texture, no draw call): lit
 * windows on the street facades and the courtyard panel blocks, glowing lamp heads, and small city lights on the
 * skyline painting. All follow `day.glow` (0 by day, rising through dusk, 1 at night; daytime.ts keys).
 */

/** Share of window cells that can light at night; each turns on at its own point of the dusk (`windowOn`). */
export const windowShare = 0.5
/** Share of building cells on the skyline painting holding a light at night: the city layer, the far layer. */
export const cityShare = [0.03, 0.014]

const fract = (x: number) => x - Math.floor(x)
/** Hash of a window: the same float hash as `nightHash` in the shaders (0..1). */
export function windowHash(x: number, y: number, z: number) {
  let a = fract(x * 0.1031),
    b = fract(y * 0.1031),
    c = fract(z * 0.1031)
  const d = a * (c + 31.32) + b * (b + 31.32) + c * (a + 31.32)
  a += d
  b += d
  c += d
  return fract((a + b) * c)
}
/** How far a window of hash h is lit at a glow (0..1), as in `nightWindow`. */
export function windowOn(h: number, glow: number) {
  if (h >= windowShare) return 0
  const e0 = fract(h * 61.7) * 0.8,
    t = Math.min(1, Math.max(0, (glow - e0) / 0.2))
  return t * t * (3 - 2 * t)
}

const glsl = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n))
const hash = `
float nightHash(vec3 p){
  p=fract(p*.1031);
  p+=dot(p,p.zyx+31.32);
  return fract((p.x+p.y)*p.z);
}`
/** Light of one window: hashed share, its own switch-on point, a tint (warm white, yellow, warm, the odd TV blue). */
const lit = `
vec3 nightWindow(float h,float glow){
  float h2=fract(h*61.7),h3=fract(h*237.3);
  float on=step(h,${glsl(windowShare)})*smoothstep(h2*.8,h2*.8+.2,glow);
  vec3 tint=h3<.07 ? vec3(.32,.48,1.) : h3<.5 ? vec3(1.,.74,.44) : h3<.8 ? vec3(1.,.6,.24) : vec3(1.,.84,.62);
  return tint*on*(.6+.5*h2);
}`
/**
 * Window cells of a sheet in its texture space: `inside` (0..1, soft edges), the window's centre u (`wc`) and its index
 * in the cell (`wk`). street: the facades sheet, six windows per width on the upper floor bands of both style rows
 * (the lower row is the upper one 448 px down). court: the panel house strip of the courtyard sheet (panel.ts), two columns
 * of windows on each of its two storeys (balconies, frames and walls outside).
 */
const cells = {
  street: `
  float wk=floor(vMapUv.x*6.);
  float wu=vMapUv.x*6.-wk-.5;
  float wv=vMapUv.y>.5 ? vMapUv.y-.4375 : vMapUv.y;
  float inside=(1.-smoothstep(.12,.16,abs(wu)))*smoothstep(.338,.348,wv)*(1.-smoothstep(.428,.438,wv));
  float wc=(wk+.5)/6.;
  // Shops on the ground floor: their dark glass, lit from the ceiling down. The dark stone style keeps to its arches.
  float wide=vMapUv.y>.5 && vMapUv.x>.5 ? .2 : .4;
  float shop=(1.-smoothstep(wide,wide+.05,abs(wu)))*smoothstep(.15,.165,wv)*(1.-smoothstep(.285,.295,wv));
  float hue=sampledDiffuseColor.r-sampledDiffuseColor.b;
  shop*=1.-smoothstep(.012,.03,hue);`,
  court: `
  float cu=(vMapUv.x-${glsl(panel.uv[0])})/${glsl(panel.uv[2] - panel.uv[0])},ct=(${glsl(panel.uv[3])}-vMapUv.y)/${glsl(panel.uv[3] - panel.uv[1])};
  float col=step(.5,cu),row=step(.5,ct);
  float cc=mix(.31,.725,col),hw=mix(.102,.133,col);
  float rc=mix(.13,.64,row),hh=mix(.105,.13,row);
  float inside=step(0.,cu)*step(cu,1.)*step(0.,ct)*step(ct,1.)
    *(1.-smoothstep(hw-.02,hw,abs(cu-cc)))*(1.-smoothstep(hh-.015,hh,abs(ct-rc)));
  float wk=col+row*2.;
  float wc=${glsl(panel.uv[0])}+cc*${glsl(panel.uv[2] - panel.uv[0])};`,
}
/** Storey of a wall point: 4 m storeys on the street, the panel house's own above its ground floor. */
const floors = { street: 'floor(nightWorld.y*.25)', court: `floor((nightWorld.y-${glsl(panel.ground)})/${glsl(panel.storey)})` }
type Shader = Parameters<T.Material['onBeforeCompile']>[0]
/**
 * Lit windows on a wall material with a map (unlit MeshBasicMaterial, the photo facades or the courtyard sheet). Each
 * window keeps one hash for good: from its centre in the world, found from the screen derivatives of world position
 * and u (exact on a flat quad, whatever its width), its floor and its index in the cell. The glow sits on the dark
 * glass pixels of the photo only (frames and walls stay dark) and fades out with the fog, not through it.
 */
export function nightWindows(s: Shader, sheet: keyof typeof cells | 'shops') {
  s.uniforms.dayGlow = day.glow
  if (sheet === 'shops') {
    // Displays of the shops sheet (empty window, bakery, flowers, café, glazed door) with their lamps on.
    s.fragmentShader =
      'uniform float dayGlow;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
  #ifdef USE_MAP
    float shown=floor((1.-vMapUv.y)*4.)*4.+floor(vMapUv.x*4.);
    if(dayGlow>0. && (shown<.5 || shown==3. || shown==4. || shown==6. || shown==11.))
      outgoingLight+=sampledDiffuseColor.rgb*vec3(1.75,1.2,.68)*dayGlow;
  #endif
  #include <opaque_fragment>`,
      )
    return
  }
  const varying = 'varying highp vec3 nightWorld; varying highp vec3 nightView;\n'
  const project = '#include <project_vertex>'
  s.vertexShader =
    varying +
    s.vertexShader.replace(
      project,
      project +
        `
  vec4 nightAt=modelMatrix*vec4(transformed,1.);
  nightWorld=nightAt.xyz;
  nightView=nightAt.xyz-cameraPosition;`,
    )
  const opaque = '#include <opaque_fragment>'
  s.fragmentShader =
    varying +
    'uniform float dayGlow;\n' +
    hash +
    lit +
    s.fragmentShader.replace(
      opaque,
      `
  #ifdef USE_MAP
  // By day the whole block is skipped (a uniform branch): no cost until dusk.
  if(dayGlow>0.){${cells[sheet]}
    vec3 gx=dFdx(nightView),gy=dFdy(nightView);
    float ux=dFdx(vMapUv.x),uy=dFdy(vMapUv.x);
    bool across=abs(ux)>abs(uy);
    float du=across ? ux : uy;
    vec2 along=(across ? gx.xz : gy.xz)/(abs(du)<1e-7 ? 1e-7 : du);
    vec2 centre=nightWorld.xz-(vMapUv.x-wc)*along;
    float h=nightHash(vec3(floor(centre*.71+.137),${floors[sheet]}*8.+wk));
    float glass=1.-smoothstep(.2,.42,dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722)));
    #ifdef USE_FOG
      float keep=1.-smoothstep(fogNear,fogFar,vFogDepth);
    #else
      float keep=1.;
    #endif
    outgoingLight+=nightWindow(h,dayGlow)*(.75+1.1*sampledDiffuseColor.rgb)*inside*glass*keep;${sheet === 'street' ? `
    outgoingLight+=vec3(1.,.7,.38)*nightWindow(h*.65,dayGlow).r*(.16+.5*smoothstep(.17,.29,wv))*shop*(1.-smoothstep(.02,.09,dot(sampledDiffuseColor.rgb,vec3(.333))))*keep;` : ''}
  }
  #endif
  ${opaque}`,
    )
}

/** Linear colour of the lamp lenses' instance tint (0xffedb5). */
const lens = 'vec3(1.,.846,.462)'
/**
 * Lamp heads that glow after sunset: instanced props whose tint is the lens colour emit warm light (fogged like the
 * rest). Set before the street tiles wrap the material (scenery.ts `illuminate`), during loading.
 */
export function lampLens(m: T.Material) {
  m.customProgramCacheKey = () => 'lamp-lens'
  m.onBeforeCompile = (s) => {
    s.uniforms.dayGlow = day.glow
    const emissive = '#include <emissivemap_fragment>'
    s.fragmentShader =
      'uniform float dayGlow;\n' +
      s.fragmentShader.replace(
        emissive,
        emissive +
          `
  #ifdef USE_COLOR
    vec3 lensOff=abs(vColor.rgb-${lens});
    totalEmissiveRadiance+=step(lensOff.r+lensOff.g+lensOff.b,.04)*dayGlow*vec3(3.,1.9,.75);
  #endif`,
      )
  }
  m.needsUpdate = true
}

/**
 * City lights on the skyline painting: a small hashed share of the opaque texels of the city and far layers that are
 * bright and grey (facades and roofs, not trees), in runs of window cells of about 3 px; fewer and dimmer far away, none in the haze
 * at the city's foot or in the clouds. Cells live in the painting's own texture space, so the lights move with it.
 */
export const skylineLights = `
  vec3 skyLights=vec3(0.);
  #ifdef USE_MAP
  if(dayGlow>0.){
    float city=step(.25,vMapUv.y)*step(vMapUv.y,.75),far=step(.75,vMapUv.y);
    vec2 cp=vMapUv*(city>.5 ? vec2(320.,400.) : vec2(400.,300.));
    vec2 cf=fract(cp)-.5;
    // A lit floor is a short run of four window cells, most of them on: rows of windows rather than single stars.
    float h=nightHash(vec3(floor(cp.x*.25),floor(cp.y),3.+far));
    float each=step(nightHash(vec3(floor(cp),5.)),.65);
    vec3 t=sampledDiffuseColor.rgb;
    float hi=max(t.r,max(t.g,t.b));
    float building=step(.9,sampledDiffuseColor.a)*step(.22,dot(t,vec3(.2126,.7152,.0722)))*step(hi-min(t.r,min(t.g,t.b)),.45*hi);
    float share=city>.5 ? ${glsl(cityShare[0])} : ${glsl(cityShare[1])};
    float spot=(1.-smoothstep(.18,.42,abs(cf.x)))*(1.-smoothstep(.18,.42,abs(cf.y)));
    float h2=fract(h*61.7);
    float on=step(h,share)*each*smoothstep(h2*.7,h2*.7+.3,dayGlow)*spot*building*(city*smoothstep(.28,.31,vMapUv.y)+far*.6);
    skyLights=(fract(h*97.)<.15 ? vec3(.6,.75,1.) : vec3(1.,.72,.4))*on*1.8;
  }
  #endif`
export const skylineHead = 'uniform float dayGlow; uniform vec4 skyShift;\n' + hash

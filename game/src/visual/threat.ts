import * as T from 'three'
/**
 * Light on the people who block the run (officers and soldiers), so that they stand out from the passers-by, first of all in
 * dark halls and at night (docs/fresh-streets/README.md). View only. `render` sets it each frame; the comic style, whose
 * figures have outlines, leaves it off.
 */
export const threat = {
  /** Fresnel edge light of the near figures. */
  rim: { value: new T.Color(0, 0, 0) },
  /** x: share of the figure's own colour added, y: even light added on top (a dark uniform has little colour to raise). */
  fill: { value: new T.Vector2() },
  /** Colour gain of the far figures. */
  far: 1,
}
/** By how dark it is around the runner: 0 in the open by day, 1 in an unlit hall or at night. */
export function threatLight(dark: number, on = true) {
  const k = Math.max(0, Math.min(1, dark))
  if (on) threat.rim.value.setRGB(1, 0.86, 0.58).multiplyScalar(0.28 + 0.12 * k)
  else threat.rim.value.setRGB(0, 0, 0)
  threat.fill.value.set(on ? 0.9 * k : 0, on ? 0.012 * k : 0)
  threat.far = on ? 1 + 1.6 * k : 1
}
/** Add the light to an actor's fragment shader; `who` is a uniform, 1 for a figure that blocks and 0 for everyone else. */
export const threatPars = 'uniform vec3 threatRim;\nuniform vec2 threatFill;\nuniform float threatens;\n'
export const threatShade = `
  outgoingLight += threatens * ( diffuseColor.rgb * threatFill.x + threatFill.y
    + threatRim * pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.5 ) );
`

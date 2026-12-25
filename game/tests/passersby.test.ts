import { expect, it } from 'vitest'
import * as T from 'three'
import { carsAhead, crowd, crowdProbe } from '../src/crowd'
import { frame } from '../src/path'
import { Route, current, length } from '../src/routes'

/** Everyone drawn while a runner at the nominal pace runs `sections` sections: what comes into sight or goes on the way. */
function watch(seed: number, tier: 'lite' | 'medium' | 'max', sections: number) {
  const route = new Route(seed, current),
    scene = new T.Scene()
  if (tier === 'lite') scene.fog = new T.Fog(0xffffff, 13, 62)
  const draw = crowd(scene, route, tier !== 'lite', undefined, undefined, undefined, tier),
    end = tier === 'lite' ? 62 * 1.2 : carsAhead
  let now: { x: number; d: number }[] = [],
    before = now,
    most = 0
  const popped: string[] = []
  crowdProbe.on = (_seed, _how, x, d) => void now.push({ x, d })
  try {
    for (let tick = 60; (tick * 11) / 60 < sections * length; tick++) {
      const z = (tick * 11) / 60
      before = now
      now = []
      route.focus(z)
      draw(z, 0, tick, frame(route, z)(0, z - 5.7))
      if (tick === 60) continue
      most = Math.max(most, now.length)
      // Officers come out of a van's door and people step in from the side: those places are the van's.
      const van = [0, 1].map((k) => route.at(Math.floor(z / length) + k).van?.z).filter((d) => d !== undefined)
      const alone = (p: { x: number; d: number }, all: typeof now) => all.every((q) => Math.hypot(p.x - q.x, p.d - q.d) > 0.8) && van.every((d) => Math.abs(p.d - d) > 6)
      for (const p of now) if (p.d - z < end - 2 && alone(p, before)) popped.push(`+${(p.d - z).toFixed(0)} at ${z.toFixed(0)}`)
      for (const p of before) if (p.d - z > -5 && alone(p, now)) popped.push(`-${(p.d - z).toFixed(0)} at ${z.toFixed(0)}`)
    }
  } finally {
    crowdProbe.on = null
  }
  return { popped, most }
}

it('passers-by, joggers and people in the way come into sight far ahead and stay until they are behind the camera', () => {
  for (const tier of ['lite', 'medium', 'max'] as const)
    for (const seed of [3, 56]) {
      const { popped, most } = watch(seed, tier, 7)
      expect(popped, `${tier}, seed ${seed}`).toEqual([])
      expect(most).toBeGreaterThan(5)
    }
}, 60000)

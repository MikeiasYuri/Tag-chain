import * as T from 'three'
import { options } from '../tier'
import { texture } from './kit'
import { installGrade, skyColor, skyDome, skyline, skylineHaze, skylineShift, sunAt } from './atmosphere'
import { length } from '../routes'

import type { StreetLook } from '../look'
import { front, frontKits, kyivFronts, loggias, type Front } from '../visual/fronts'
import { furniture } from '../visual/furniture'

/** Horizon haze; the fog colour and the base of the skyline paintings. */
const haze = 0xc4d0db
/**
 * Skyline slide per metre run (city, far, clouds): one painting width every 1.1 km for the city, slower behind it, so
 * the far city drifts a little like parallax and no two streets close on the same picture. A fresh offset and mirror
 * per section is taken only while the painting is out of view (the camera looking sideways at the end of a turn).
 */
export const skylineRate = [1 / 1100, 1 / 2200, 1 / 3300]
/** Painting offsets (0..2 of the mirrored repeat) and mirror of a section, from its index. */
export function skylineSeed(section: number) {
  const h = Math.imul(section + 1, 0x9e3779b1) >>> 0,
    k = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0
  return { city: (k & 1023) / 512, far: ((k >>> 10) & 1023) / 512, clouds: ((k >>> 20) & 1023) / 512, mirror: (k >>> 30) & 1 ? -1 : 1 }
}

/** Download the Kyiv day textures and return the street look built from them. */
export const load = () => cityLook('facades', 'skyline')
/**
 * The street look of a city with these facade and skyline sheets (laid out like Kyiv's), and stone setts if it has them;
 * `air`: metres where the haze starts, where it closes, and where it closes on max.
 */
export async function cityLook(houses: string, view: string, stones?: string, air = [22, 78, 104], styles: readonly Front[] = kyivFronts): Promise<StreetLook> {
  const [asphalt, paving, facadeMap, skyMap, cash, cast, faces, setts] = await Promise.all([
    texture('asphalt', true, true),

    texture('paving', true, true),

    texture(houses),

    texture(view),
    texture('cash'),
    texture('cast'),
    texture('faces'),
    stones ? texture(stones, true, true) : undefined,
  ])
  const all = [asphalt, paving, facadeMap, skyMap, cash, cast, faces, ...(setts ? [setts] : [])]
  return {
    async extras(this: StreetLook) {
      ;[this.normal, this.tiles] = await Promise.all([texture('asphalt_n', false, true), texture('paving_n', false, true)])
    },
    cash,
    cast,
    faces,
    asphalt,
    setts,
    paving,
    facades: facadeMap,
    detail: (name) => texture(name),
    fronts: { styles, front, loggias, kits: frontKits },
    furniture,
    build(scene, renderer, _theme, items, tier) {
      installGrade()
      const anisotropy = Math.min(
        options(tier, 1).anisotropy,
        renderer.capabilities.getMaxAnisotropy(),
        tier === 'max' ? 4 : 2,
      )
      for (const t of all) t.anisotropy = t === skyMap ? 1 : anisotropy
      renderer.toneMapping = T.CustomToneMapping
      renderer.toneMappingExposure = 1.12
      const sky = skyColor(haze, 0x5a8fd6)
      scene.fog = new T.Fog(haze, air[0], air[tier === 'max' ? 2 : 1])
      const sun = new T.DirectionalLight(0xfff0da, 2.6)
      sun.position.copy(sunAt)
      scene.add(sun)
      // The painting slides along its width (atmosphere.ts): mirrored repeat continues it without a seam.
      if (skyMap.wrapS !== T.MirroredRepeatWrapping) {
        skyMap.wrapS = T.MirroredRepeatWrapping
        skyMap.needsUpdate = true
      }
      const dome = skyDome(sky, true)
      const paintings = skyline(skyMap, true)
      scene.add(dome, paintings)
      const view = new T.Vector3()
      let seeded = -1,
        seed = skylineSeed(0)
      return {
        update(z, next, time, camera) {
          dome.position.copy(camera.position)
          if (scene.fog) skylineHaze.value.copy(scene.fog.color).convertLinearToSRGB()
          paintings.position.set(camera.position.x, 0, camera.position.z)
          // The paintings stand across both axes: halfway round a bend the camera looks between them, past houses, so a
          // new section's picture is taken there and never seen to jump.
          const section = Math.floor(Math.max(0, z) / length)
          camera.getWorldDirection(view)
          if (seeded < 0 || (section !== seeded && Math.abs(Math.abs(view.x) - Math.abs(view.z)) < 0.12)) {
            seeded = section
            seed = skylineSeed(section)
          }
          const d = Math.max(0, z)
          skylineShift.value.set(
            (seed.city + d * skylineRate[0]) % 2,
            (seed.far + d * skylineRate[1]) % 2,
            (seed.clouds + d * skylineRate[2]) % 2,
            seed.mirror,
          )
        },
        dispose() {
          for (const t of all) t.dispose()
        },
      }
    },
  }
}

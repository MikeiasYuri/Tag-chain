// House fronts with depth, and what stands along the streets (docs/visual/streets): inside the wall, out of the lanes.
import { expect, it } from 'vitest'
import { facadeLook, facadeStyles } from '../src/visual/facade'
import { front, frontKits, kyivFronts, loggia, loggias, lvivFronts, type Corner } from '../src/visual/fronts'
import { furnish, type Yard } from '../src/visual/furniture'
import { panelWall } from '../src/visual/panel'

const area = (a: Corner, b: Corner, c: Corner) => ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2

it('every opening and sign lies inside its 12 m style, in order', () => {
  for (const styles of [kyivFronts, lvivFronts]) {
    expect(styles).toHaveLength(facadeStyles.length)
    for (const s of styles)
      for (const list of [s.ground, s.upper]) {
        let from = 0
        for (const o of list) {
          expect(o.x[0]).toBeGreaterThan(from)
          expect(o.x[1]).toBeLessThan(12)
          expect(o.y[1]).toBeGreaterThan(o.y[0])
          expect(o.y[1]).toBeLessThan(4)
          from = o.x[1]
        }
      }
  }
})

it.each(['medium', 'max'] as const)('%s: a front covers its whole wall, keeps to its span and stays off the footway', (tier) => {
  let most = 0
  for (const styles of [kyivFronts, lvivFronts])
    for (let b = 0; b < 60; b++)
      for (const near of [0, 1] as const)
        for (const shops of [false, true])
          for (const [span, h] of [[12, 16], [5.3, 12], [2.2, 14]] as const) {
            const look = facadeLook(5, b, near ? 8.5 : -8.5)
            let quads = 0,
              wall = 0
            const wrong: string[] = []
            front((_, p, q, r, s, uv) => {
              quads++
              for (const c of [p, q, r, s])
                // A picture may run on behind the wall by its own depth, nothing else leaves the block.
                if (!c.every(Number.isFinite) || c[0] < -0.2 + Math.min(0, c[2]) || c[0] > span + 0.2 - Math.min(0, c[2]) || c[2] > (c[1] > 3 ? 0.8 : 0.25)) wrong.push(c.join())
              if (uv.some((n) => n < -0.02 || n > 1.02)) wrong.push('uv ' + uv.join())
              // Everything seen from straight ahead: the wall plane and what stands back in it.
              if ([p, q, r, s].every((c) => c[2] <= 0 && c[2] === p[2])) wall += Math.abs(area(p, q, r)) + Math.abs(area(p, r, s))
            }, styles, frontKits[tier], look, span, h, near, shops)
            expect(wrong, `${b} ${near} ${shops} ${span}`).toEqual([])
            expect(wall).toBeGreaterThan(span * Math.ceil(h / 4) * 4 * 0.95)
            if (span === 12) most = Math.max(most, quads)
          }
  // Quads of the richest 12 m front.
  expect(most).toBeLessThan(tier === 'max' ? 260 : 90)
})

it('is the same front every time, and lite asks for none', () => {
  const list = () => {
    const out: unknown[] = []
    front((...q) => out.push(q), kyivFronts, frontKits.max, facadeLook(9, 3, 8.5), 12, 16, 1, false)
    return out
  }
  expect(list()).toEqual(list())
  expect(frontKits.lite).toMatchObject({ storeys: 0, balconies: 0, loggias: 0 })
})

it('balconies of a panel house stand out above head height, inside their piece of wall', () => {
  let n = 0
  for (const flip of [false, true])
    for (const p of panelWall(36, 28, flip))
      loggias((...c) => {
        n++
        for (const [o, y, out] of c.slice(0, 4) as Corner[]) {
          expect(o >= p.a && o <= p.b && y > 3.9 && y < 28 && out >= 0 && out <= loggia).toBe(true)
        }
      }, frontKits.max, [p], 0, 0xffffff)
  expect(n).toBeGreaterThan(0)
})

it('street furniture keeps off the lanes and the walkers, and out of what is taken', () => {
  for (const tier of ['medium', 'max'] as const)
    for (let index = 0; index < 80; index++)
      for (const [kind, lines] of [['street', [8.5, 8.5]], ['street', [15, 15]], ['pavement', [17, 5.6]]] as const) {
        const low = (x: number, w: number, y: number, h: number, d: number) => {
          expect(d - index * 108).toBeGreaterThan(0)
          expect(d - index * 108).toBeLessThan(108)
          if (y - h / 2 > 2.3) return
          const [a, b] = [Math.abs(x) - w / 2, Math.abs(x) + w / 2]
          // Walkers at 6.9 and joggers up to 7.6 m on a street; 4.1 m (left: 2.6) on the pavement, whose road lies from 3 to 14.
          if (kind === 'street') expect(b < 6.5 ? a >= 5.6 : a > 7.8, `${x} ${w}`).toBe(true)
          else expect(x > 0 ? a > 4.6 && b < 5.6 : a > 14 && b < 17).toBe(true)
        }
        const yard: Yard = {
          box: (x, y, d, w, h) => low(x, w, y, h, d),
          rod: (x, y, d, w, h) => low(x, w, y, h, d),
          bush: (x, y, d, size) => low(x, size * 0.9, y, size, d),
          tree: (x, d) => low(x, 0.3, 1, 2, d),
          lens: () => {},
        }
        furnish(yard, { kind, start: index * 108, index, seed: 7, tier, lines, green: true, taken: () => false })
        let made = 0
        const count = () => void made++
        furnish({ box: count, rod: count, bush: count, tree: count, lens: count }, { kind, start: 0, index, seed: 7, tier, lines, green: true, taken: (e) => e < 0 || kind === 'street' })
        if (kind === 'street') expect(made).toBe(0)
      }
})

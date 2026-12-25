import { describe, expect, it } from 'vitest'
// @ts-expect-error -- plain ESM tool script without .d.ts
import { checkSimulationPurity, checkTerminology, runInvariants } from '../tools/check-invariants.mjs'

describe('check-invariants sensor', () => {
  it('passes on the current repository with zero violations', () => {
    const result = runInvariants()
    expect(result.filesChecked).toBeGreaterThan(0)
    expect(result.failures).toEqual([])
    expect(result.ok).toBe(true)
  })

  it('catches forbidden terminology and provides actionable FIX guidance', () => {
    const badGhost = ['gho', 'st'].join('')
    const badCoins = ['co', 'ins'].join('')
    const snippet = [
      `const replay = "${badGhost}"`,
      `const reward = "${badCoins}"`,
      'const ok = "recording opponent cash bundle"',
    ].join('\n')

    const failures = checkTerminology(snippet, 'game/src/example.ts')
    expect(failures).toHaveLength(2)
    expect(failures[0].line).toBe(1)
    expect(failures[0].message).toContain('FIX:')
    expect(failures[0].message).toContain('recording')
    expect(failures[1].line).toBe(2)
    expect(failures[1].message).toContain('FIX:')
    expect(failures[1].message).toContain('cash')
  })

  it('allows negative regex assertions in test files', () => {
    const badWord = ['gho', 'st'].join('')
    const line = `expect(copy).not.toMatch(/${badWord}/i)`
    expect(checkTerminology(line, 'game/tests/copy.test.ts')).toEqual([])
  })

  it('catches impure imports and nondeterministic globals in simulation.ts', () => {
    const impure = [
      "import * as THREE from 'three'",
      'const t1 = Date.now()',
      'const t2 = performance.now()',
      'const r = Math.random()',
      'const w = window.innerWidth',
      'const d = document.body',
    ].join('\n')

    const failures = checkSimulationPurity(impure, 'game/src/simulation.ts')
    expect(failures.map((f: { rule: string }) => f.rule)).toEqual([
      'no-three-import',
      'no-date-now',
      'no-performance-now',
      'no-math-random',
      'no-window',
      'no-document',
    ])
    for (const f of failures) expect(f.message).toContain('FIX:')
  })

  it('ignores commented-out references and passes clean simulation code', () => {
    const clean = [
      '// Do not use Math.random(), Date.now(), or window here.',
      '/* performance.now() and document are also forbidden */',
      'export function stepTick(tick: number) {',
      '  return tick + 1',
      '}',
    ].join('\n')

    expect(checkSimulationPurity(clean, 'game/src/simulation.ts')).toEqual([])
  })
})

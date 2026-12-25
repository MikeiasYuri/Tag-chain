// Structural invariants sensor. Usage: npm run check:invariants
// Enforces:
// 1. Canonical terminology across game/src/ and game/tests/ (no forbidden terms).
// 2. Deterministic, headless purity in game/src/simulation.ts.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const CODE_EXTS = new Set(['.ts', '.mts', '.js', '.mjs'])

const FORBIDDEN_TERMS = [
  {
    pattern: /\bghosts?\b/gi,
    fix: (term) =>
      `FIX: Replace "${term}" with canonical term "recording" or "opponent" (see game/AGENTS.md).`,
  },
  {
    pattern: /\bcoins?\b/gi,
    fix: (term) =>
      `FIX: Replace "${term}" with canonical term "cash" or "bundle" (see game/AGENTS.md).`,
  },
]

const SIMULATION_RULES = [
  {
    rule: 'no-three-import',
    pattern: /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]three(?:\/[^'"]*)?['"]/,
    message:
      'FIX: Remove Three.js import from simulation.ts; keep rendering in game/src/visual/ or game/src/render.ts (see game/AGENTS.md).',
  },
  {
    rule: 'no-date-now',
    pattern: /\bDate\.now\b/,
    message:
      'FIX: Remove Date.now() from simulation.ts; use deterministic 60 Hz tick counters instead.',
  },
  {
    rule: 'no-performance-now',
    pattern: /\bperformance\.now\b/,
    message:
      'FIX: Remove performance.now() from simulation.ts; use deterministic 60 Hz tick counters instead.',
  },
  {
    rule: 'no-math-random',
    pattern: /\bMath\.random\b/,
    message:
      'FIX: Remove Math.random() from simulation.ts; use the seeded deterministic PRNG instead.',
  },
  {
    rule: 'no-window',
    pattern: /\bwindow\b/,
    message:
      'FIX: Remove window access from simulation.ts; simulation must run headless in Node and Vitest.',
  },
  {
    rule: 'no-document',
    pattern: /\bdocument\b/,
    message:
      'FIX: Remove document access from simulation.ts; simulation must run headless in Node and Vitest.',
  },
]

/** Strip JS/TS comments while preserving newline count so line numbers remain exact. */
function stripComments(source) {
  let out = ''
  let i = 0
  let quote = ''
  while (i < source.length) {
    const ch = source[i]
    const next = source[i + 1]
    if (quote) {
      out += ch
      if (ch === '\\' && i + 1 < source.length) {
        out += next
        i += 2
        continue
      }
      if (ch === quote) quote = ''
      i += 1
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      out += ch
      i += 1
      continue
    }
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n'
        i += 1
      }
      i += 2
      continue
    }
    out += ch
    i += 1
  }
  return out
}

/** Check canonical terminology in a single source file. */
export function checkTerminology(source, filePath) {
  const failures = []
  const normalized = filePath.replace(/\\/g, '/')
  const isTestFile = /(?:^|\/)tests\//.test(normalized) || /\.test\.[cm]?[jt]s$/.test(normalized)
  const lines = source.split('\n')

  lines.forEach((line, idx) => {
    // Allow explicit negative regex assertions in tests (e.g. expect(...).not.toMatch(/...|.../)).
    if (isTestFile && /\.not\.toMatch\s*\(/.test(line)) return
    for (const { pattern, fix } of FORBIDDEN_TERMS) {
      pattern.lastIndex = 0
      for (const match of line.matchAll(pattern)) {
        const term = match[0]
        failures.push({
          file: normalized,
          line: idx + 1,
          rule: 'canonical-terminology',
          term,
          message: `${normalized}:${idx + 1}: forbidden term "${term}". ${fix(term)}`,
        })
      }
    }
  })

  return failures
}

/** Check deterministic headless purity of simulation.ts. */
export function checkSimulationPurity(source, filePath = 'game/src/simulation.ts') {
  const failures = []
  const normalized = filePath.replace(/\\/g, '/')
  const clean = stripComments(source)
  const lines = clean.split('\n')

  lines.forEach((line, idx) => {
    for (const { rule, pattern, message } of SIMULATION_RULES) {
      if (pattern.test(line)) {
        failures.push({
          file: normalized,
          line: idx + 1,
          rule,
          message: `${normalized}:${idx + 1}: simulation purity violation (${rule}). ${message}`,
        })
      }
    }
  })

  return failures
}

function walkCodeFiles(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) {
      walkCodeFiles(full, acc)
    } else if (CODE_EXTS.has(extname(entry))) {
      acc.push(full)
    }
  }
  return acc
}

/** Run all structural invariants against a repo root directory. */
export function runInvariants(rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '../..')) {
  const failures = []
  const scanRoots = [join(rootDir, 'game/src'), join(rootDir, 'game/tests')]
  const files = scanRoots.flatMap((dir) => walkCodeFiles(dir)).sort()

  for (const absPath of files) {
    const relPath = relative(rootDir, absPath).replace(/\\/g, '/')
    const source = readFileSync(absPath, 'utf8')
    failures.push(...checkTerminology(source, relPath))
  }

  const simRel = 'game/src/simulation.ts'
  const simSource = readFileSync(join(rootDir, simRel), 'utf8')
  failures.push(...checkSimulationPurity(simSource, simRel))

  return {
    ok: failures.length === 0,
    filesChecked: files.length,
    failures,
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const result = runInvariants()
  if (!result.ok) {
    console.error(`Invariants gate failed (${result.failures.length}):`)
    for (const f of result.failures) console.error('  ' + f.message)
    process.exit(1)
  }
  console.log(`Invariants gate passes: ${result.filesChecked} files checked (terminology + simulation purity).`)
}

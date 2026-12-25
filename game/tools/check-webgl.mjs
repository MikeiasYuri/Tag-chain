// WebGL errors and GPU memory of the real game (docs/generated-checks/README.md).
// Usage: npm run build && npm run check:webgl [-- tiers] [styles]   (default "lite,medium,max" "classic,comic")
// Plays the runner from the menu to the result screen and stops on the way to draw every section type of the route, twice
// per tier and style:
//   errors: webgl-lint checks every WebGL call; any error it, the browser or the page reports fails the check;
//   memory: webgl-memory adds up the live textures, buffers and renderbuffers. The peak must stay inside the tier's
//           texture allowance of tools/budget.mjs, and nothing may stay after the run.
// Both libraries are injected from outside and are not in the build. They count what the game asks for, not what a
// phone's driver really spends. Needs Playwright with Chromium (not a project dependency), like tools/budget.mjs.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const [tiers = 'lite,medium,max', styles = 'classic,comic'] = process.argv.slice(2)
const MB = 1024 * 1024
/** The decoded texture allowance per tier of tools/budget.mjs (`profiles`), here for everything on the GPU. */
const allowance = { lite: 64 * MB, medium: 192 * MB, max: 512 * MB }
for (const tier of tiers.split(',')) if (!allowance[tier]) throw new Error('Unknown tier: ' + tier)

const library = (name) => readFileSync(join(root, 'node_modules', name, name + '.js'), 'utf8')
const libraries = { errors: library('webgl-lint'), memory: library('webgl-memory') }
const { chromium } = createRequire(import.meta.url)('playwright')
const server = await preview({ root, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'warn' })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const failures = []
const rows = []

/** Before the page's own scripts: keep every context, switch the libraries on and note the memory peak. */
function watch() {
  const contexts = (window.watched = { list: [], lint: 0, peak: 0, textures: 0 })
  const own = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const gl = own.call(this, type, ...rest)
    if (gl && /webgl/.test(type) && !contexts.list.includes(gl)) {
      contexts.list.push(gl)
      const lint = gl.getExtension('GMAN_debug_helper')
      if (lint) {
        contexts.lint++
        // Never stop checking (the default is 1,000 draw calls), and report every error instead of stopping at one.
        lint.setConfiguration({ maxDrawCalls: 0, throwOnError: false })
      }
    }
    return gl
  }
  contexts.now = () => {
    let total = 0,
      textures = 0
    for (const gl of contexts.list) {
      const info = gl.getExtension('GMAN_webgl_memory')?.getMemoryInfo()
      total += info?.memory.total ?? 0
      textures += info?.resources.texture ?? 0
    }
    if (total > contexts.peak) Object.assign(contexts, { peak: total, textures })
    return total
  }
  setInterval(contexts.now, 100)
}

/** One run from the menu to the result screen; returns what the page's contexts looked like. */
async function play(what, tier, style) {
  const name = `${tier} ${style} ${what}`
  const page = await browser.newPage({ viewport: { width: 390, height: 780 } })
  const seen = new Set()
  const fail = (text) => {
    // The game gives a finished run's context back on purpose.
    if (text.includes('error in loseContext(): CONTEXT_LOST_WEBGL')) return
    const line = `${name}: ${text.slice(0, 600)}`
    if (!seen.has(line)) failures.push(line)
    seen.add(line)
  }
  page.on('pageerror', (e) => fail(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|INVALID_|undefined uniform/i.test(m.text())) fail(m.text())
  })
  try {
    await page.addInitScript(libraries[what])
    await page.addInitScript(watch)
    await page.goto(`${server.resolvedUrls.local[0]}?debug&tier=${tier}&style=${style}`)
    await page.waitForSelector('#runner', { timeout: 60000 })
    await page.evaluate(() => {
      window.tagChain.auto = true
      document.querySelector('#runner').click()
    })
    await page.waitForFunction(() => window.tagChain.endurance, null, { timeout: 60000 })
    await page.evaluate(async () => {
      const d = window.tagChain
      const end = performance.now() + 5000
      while (performance.now() < end && d.endurance) await new Promise(requestAnimationFrame)
      if (!d.endurance) throw Error('the run ended early')
      d.paused = true
      // The first section of every type, at its entry and its middle, on another minute of the day each time.
      const first = new Map()
      for (let i = 1; i < 600; i++) if (!first.has(d.route.typeAt(i).id)) first.set(d.route.typeAt(i).id, i)
      let k = 0
      for (const i of first.values())
        for (const at of [4, 54]) {
          d.distance = i * 108 + at
          d.minute = (k++ * 7) % 30
          await new Promise(requestAnimationFrame)
          await new Promise(requestAnimationFrame)
        }
      d.distance = d.minute = null
      window.sections = first.size
      window.watched.now()
      Object.assign(d, { paused: false, timeScale: 100000 })
    })
    await page.waitForSelector('#retry', { timeout: 60000 })
    const result = await page.evaluate(() => {
      const { list, lint, peak, textures, now } = window.watched
      return { sections: window.sections, contexts: list.length, lint, peak, textures, left: now(), drawn: window.tagChain.stats.tier }
    })
    if (result.drawn !== tier) fail(`drew ${result.drawn}`)
    return { ...result, fail }
  } catch (e) {
    fail(e.message)
  } finally {
    await page.close()
  }
}

async function check(tier, style) {
  const errors = await play('errors', tier, style)
  if (errors && (!errors.contexts || errors.lint !== errors.contexts)) errors.fail('webgl-lint was not on')
  const memory = await play('memory', tier, style)
  if (memory) {
    if (!memory.peak) memory.fail('webgl-memory was not on')
    if (memory.peak > allowance[tier]) memory.fail(`peak ${(memory.peak / MB).toFixed(1)} MB, allowed ${allowance[tier] / MB} MB`)
    if (memory.left) memory.fail(`${(memory.left / MB).toFixed(1)} MB stays after the run`)
  }
  rows.push({
    tier,
    style,
    'peak MB': memory ? +(memory.peak / MB).toFixed(1) : '-',
    'allowed MB': allowance[tier] / MB,
    textures: memory?.textures ?? '-',
    'section types': memory?.sections ?? '-',
    'left MB': memory ? +(memory.left / MB).toFixed(1) : '-',
  })
}

try {
  // The styles of a tier side by side: two pages at a time.
  for (const tier of tiers.split(',')) await Promise.all(styles.split(',').map((style) => check(tier, style)))
} finally {
  await browser.close()
  await server.close()
}
console.table(rows)
if (failures.length) {
  console.error('WebGL check failed:\n' + failures.join('\n'))
  process.exit(1)
}
console.log('No WebGL errors, memory inside the allowance and freed after the run.')

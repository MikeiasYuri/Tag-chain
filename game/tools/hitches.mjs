// What still reaches the GPU for the first time while a run is being played: shader programs linked or first drawn after
// the loading screen. Each is a stall on a phone, so there should be none. Exits 1 when it finds one.
// Usage: npm run build && node tools/hitches.mjs [tiers] [styles] [seconds]   (default "medium,max" "classic,comic" 30)
// The runner plays itself on a small page (software rendering: the step times and script times are not a phone's).
// Needs Playwright with Chromium (not a project dependency). Uses the ?debug hooks from src/debug.ts.
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const [tiers = 'medium,max', styles = 'classic,comic', seconds = '30'] = process.argv.slice(2)
const { chromium } = createRequire(import.meta.url)('playwright')
const server = await preview({ root, preview: { port: Number(process.env.PORT ?? 4319), strictPort: true }, logLevel: 'warn' })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let found = 0
try {
  for (const tier of tiers.split(','))
    for (const style of styles.split(',')) {
      const page = await browser.newPage({ viewport: { width: 112, height: 220 } })
      page.on('pageerror', (e) => console.error(e.message))
      await page.addInitScript(() => {
        const gl = WebGL2RenderingContext.prototype
        const log = (window.gpu = { menu: 0, load: 0, drawn: 0, late: [], phase: 'menu' })
        const seen = new WeakSet()
        let program = null
        const wrap = (name, before) => {
          const own = gl[name]
          gl[name] = function (...args) {
            before(...args)
            return own.apply(this, args)
          }
        }
        const late = (what) => log.phase === 'run' && log.late.push([what, window.tagChain.stats.tick, window.tagChain.stats.section].join(' '))
        wrap('linkProgram', () => (log.phase === 'run' ? late('linked') : log[log.phase]++))
        wrap('useProgram', (p) => (program = p))
        for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
          wrap(name, () => {
            if (!program || seen.has(program)) return
            seen.add(program)
            if (log.phase === 'load') log.drawn++
            late('first drawn')
          })
      })
      await page.goto(`${server.resolvedUrls.local[0]}?debug&tier=${tier}&style=${style}`)
      await page.waitForSelector('#runner', { timeout: 60000 })
      await page.evaluate(() => {
        window.tagChain.auto = true
        window.gpu.phase = 'load'
        document.querySelector('#runner').click()
      })
      await page.waitForSelector('aside', { timeout: 60000 })
      const result = await page.evaluate(async (ms) => {
        window.gpu.phase = 'run'
        const end = performance.now() + ms
        while (performance.now() < end && !document.querySelector('#retry')) await new Promise(requestAnimationFrame)
        return { ...window.gpu, metres: Math.round((window.tagChain.stats.tick / 60) * 11), loaded: window.tagChain.loaded }
      }, Number(seconds) * 1000)
      found += result.late.length
      console.log(
        `${tier} ${style}: programs menu ${result.menu}, run ${result.load} (${result.drawn} drawn before the first frame); ` +
          `late in about ${result.metres} m: ${result.late.length ? result.late.join(', ') : 'none'}; load ms ${JSON.stringify(result.loaded.ms)}`,
      )
      await page.close()
    }
} finally {
  await browser.close()
  await server.close()
}
process.exit(found ? 1 : 0)

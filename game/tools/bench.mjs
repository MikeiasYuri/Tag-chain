// Run from game/ after npm run build, with Playwright available as for tools/budget.mjs.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { preview } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright')
const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'warn' })
let browser
try {
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  for (const tier of ['lite', 'max']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 780 } })
    const logs = []
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'log' && message.text().startsWith('{')) logs.push(message.text())
    })
    await page.goto(server.resolvedUrls.local[0] + '?bench=1&tier=' + tier)
    await page.waitForFunction(() => window.__TAG_BENCH, undefined, { timeout: 90000 })
      .catch((error) => { throw new Error(errors.join('\n') || error.message) })
    const result = await page.evaluate(() => window.__TAG_BENCH)
    assert.deepEqual(errors, [])
    assert.deepEqual(logs, [JSON.stringify(result)])
    const times = ['avgMs', 'p1LowMs', 'minMs', 'maxMs']
    assert.deepEqual(Object.keys(result).sort(), ['frames', ...times, 'seed', 'tier'].sort())
    assert.equal(result.tier, tier)
    assert.equal(result.seed, 50)
    assert.ok(Number.isInteger(result.frames) && result.frames > 0)
    for (const key of times) {
      const ms = result[key]
      assert.ok(Number.isFinite(ms) && ms > 0 && result.minMs <= ms && ms <= result.maxMs, key)
    }
    const duration = result.avgMs * result.frames
    assert.ok(duration >= 11999 && duration <= 12001 + result.maxMs)
    console.log(logs[0])
    await page.close()
  }
} finally {
  await browser?.close()
  await server.close()
}

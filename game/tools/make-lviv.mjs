// Regenerates Lviv's street textures: node tools/make-lviv.mjs [--preview <dir>]
// Same tool chain as make-assets.mjs: headless Chromium paints (canvas 2D), sharp encodes. Needs Playwright with
// Chromium installed (not a project dependency).
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, '../src/skins/assets')
const preview = process.argv.includes('--preview') ? process.argv[process.argv.indexOf('--preview') + 1] : null
const { chromium } = createRequire(import.meta.url)('playwright')

/** Painter -> shipped size and quality. Painters work at twice the size, setts at their own. */
const jobs = {
  lvivFacades: { size: 1024, webp: 78, avif: 54 },
  lvivSkyline: { size: 1024, webp: 76, avif: 50 },
  lvivSetts: { size: 512, webp: 76, avif: 50 },
}
const facade = 'data:image/jpeg;base64,' + readFileSync(join(here, '../assets-src/facade-atlas.jpg')).toString('base64')

const browser = await chromium.launch()
const page = await browser.newPage()
page.on('pageerror', (e) => console.error(e))
await page.setContent('<!doctype html><meta charset="utf-8"><body>')
await page.evaluate((layout) => (window.layout = layout), JSON.parse(readFileSync(join(here, '../src/skins/layout.json'), 'utf8')))
for (const file of ['core.js', 'lviv.js']) await page.addScriptTag({ path: join(here, 'paint', file) })
await page.evaluate(async (url) => {
  const img = new Image()
  img.src = url
  await img.decode()
  window.src = { facade: img }
}, facade)
if (preview) mkdirSync(preview, { recursive: true })
const rows = []
for (const [job, q] of Object.entries(jobs)) {
  const images = await page.evaluate((name) => Object.fromEntries(Object.entries(window.paint[name]()).map(([k, c]) => [k, c.toDataURL('image/png')])), job)
  for (const [name, url] of Object.entries(images)) {
    const png = await sharp(Buffer.from(url.split(',')[1], 'base64')).resize(q.size, q.size, { kernel: 'lanczos3' }).png().toBuffer()
    if (preview) writeFileSync(join(preview, name + '.png'), png)
    // WebP is always shipped; AVIF beside it, and used where the browser decodes it.
    const webp = await sharp(png).webp({ quality: q.webp, effort: 6, alphaQuality: 90 }).toBuffer(),
      avif = await sharp(png).avif({ quality: q.avif, effort: 7 }).toBuffer()
    writeFileSync(join(out, `${name}.webp`), webp)
    if (avif.length < webp.length) writeFileSync(join(out, `${name}.avif`), avif)
    rows.push({ name, size: q.size, webp: webp.length, avif: avif.length })
  }
}
await browser.close()
console.table(rows)

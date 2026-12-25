// The courtyard sheet: the owner's 4 by 4 atlas, with its three unused play and laundry cells (bottom row) replaced by a
// strip of panel house that tiles: two whole storeys of the house cell, one cell wide (src/visual/panel.ts has its place).
// Usage: node tools/make-courtyard.mjs (also called by make-assets.mjs)
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
/** Sheet size, the strip's cells and the margin inside them (px): the picture runs on into the margin, so mips never bleed. */
const size = 768,
  cells = [576, 192],
  margin = [8, 6]
export async function makeCourtyard(out = join(root, 'src/skins/assets')) {
  const source = join(root, 'assets-src/gameplay-v2/courtyard-atlas.jpg')
  // Two storeys of the house cell, from under one balcony slab to under the next but one.
  const [w, h] = [cells[0] - 2 * margin[0], cells[1] - 2 * margin[1]]
  const storeys = await sharp(source).extract({ left: 518, top: 56, width: 500, height: 316 }).resize(w, h, { fit: 'fill' }).png().toBuffer()
  const mirrored = await sharp(storeys).flop().png().toBuffer()
  const across = []
  for (const [k, input] of [[-1, mirrored], [0, storeys], [1, mirrored]])
    for (const row of [-1, 0, 1]) across.push({ input, left: (k + 1) * w, top: (row + 1) * h })
  const field = await sharp({ create: { width: 3 * w, height: 3 * h, channels: 3, background: '#000' } }).composite(across).png().toBuffer()
  const strip = await sharp(field).extract({ left: w - margin[0], top: h - margin[1], width: cells[0], height: cells[1] }).png().toBuffer()
  const sheet = await sharp(source).resize(size, size, { fit: 'fill' }).png().toBuffer()
  return sharp(sheet).composite([{ input: strip, left: 0, top: size - cells[1] }]).webp({ quality: 55, effort: 6 }).toFile(join(out, 'courtyard.webp'))
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log((await makeCourtyard()).size, 'bytes')

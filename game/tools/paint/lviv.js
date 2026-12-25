// Lviv street textures: facade atlas, skyline layers and stone setts. Runs after core.js (tools/make-lviv.mjs).
// Forms follow photographs and descriptions of the real houses (docs/lviv/README.md); no photograph is copied. Wall,
// window, door and roof surfaces come from the owner's facade sheet, stonework is modelled as a height field and lit.
/* eslint-disable */
;(() => {
  const { rng, hash, smooth, mix, fbm, canvas, pixels, shade, rgb, css } = window.core
  const L = window.layout
  /** Everything is painted at twice the shipped size. */
  const K = 2

  /** One cell of the owner's 4x4 sheet, cropped by fractions of the cell. */
  function crop(row, col, x0 = 0, y0 = 0, x1 = 1, y1 = 1) {
    const img = window.src.facade,
      n = img.width / 4,
      pad = n * 0.02,
      w = n - 2 * pad
    return [col * n + pad + x0 * w, row * n + pad + y0 * w, (x1 - x0) * w, (y1 - y0) * w]
  }
  /** Repeating surface from a cell, mirrored so that it has no seam; `size` is the width of one copy, `tint` multiplies. */
  function surface(cell, size, tint, flat = 0) {
    const h = Math.round((size * cell[3]) / cell[2]),
      c = canvas(size * 2, h * 2),
      g = c.getContext('2d')
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      g.save()
      g.translate(i ? size * 2 : 0, j ? h * 2 : 0)
      g.scale(i ? -1 : 1, j ? -1 : 1)
      g.drawImage(window.src.facade, ...cell, 0, 0, size, h)
      g.restore()
    }
    if (flat) {
      // Quieter plaster: blend towards the cell's mean colour.
      const m = canvas(1, 1),
        mg = m.getContext('2d')
      mg.drawImage(c, 0, 0, 1, 1)
      const [r, gg, b] = mg.getImageData(0, 0, 1, 1).data
      g.fillStyle = `rgba(${r},${gg},${b},${flat})`
      g.fillRect(0, 0, c.width, c.height)
    }
    if (tint !== undefined) {
      g.globalCompositeOperation = 'multiply'
      g.fillStyle = css(rgb(tint))
      g.fillRect(0, 0, c.width, c.height)
    }
    return g.createPattern(c, 'repeat')
  }

  /** A facade: colours and a height field side by side, drawn in the atlas's own pixels. */
  function relief(w, h) {
    const colour = canvas(w * K, h * K),
      depth = canvas(w * K, h * K),
      c = colour.getContext('2d'),
      d = depth.getContext('2d', { willReadFrequently: true })
    const each = (fn) => {
      for (const g of [c, d]) {
        g.save()
        g.beginPath()
        fn(g)
        g.restore()
      }
    }
    const style = (g, fill, z) => (g === c ? fill : `rgb(${z},${z},${z})`)
    const o = {
      c,
      d,
      /** Fill a path given in atlas pixels. Patterns keep their own size. */
      path(fn, fill, z) {
        each((g) => {
          g.scale(K, K)
          fn(g)
          g.setTransform(1, 0, 0, 1, 0, 0)
          if (g === d && z === undefined) return
          g.fillStyle = style(g, fill, z)
          if (g === d || fill) g.fill('evenodd')
        })
      },
      box: (x, y, w, h, fill, z) => o.path((g) => g.rect(x, y, w, h), fill, z),
      /** Stone with sloping edges: a raised block, `r` its bevel. */
      block(x, y, w, h, fill, z, r = 1.5, from = 100) {
        o.box(x, y, w, h, fill, from)
        for (let i = 1; i <= 3; i++) {
          const e = (r * i) / 3
          if (w > 2 * e && h > 2 * e) o.box(x + e, y + e, w - 2 * e, h - 2 * e, null, Math.round(from + ((z - from) * i) / 3))
        }
      },
      /** A facet block of diamond rustication. */
      diamond(x, y, w, h, fill, z, from = 100) {
        o.box(x, y, w, h, fill, from - 12)
        const n = 7
        for (let i = 0; i < n; i++) {
          const e = 1 + (i / n) * (h / 2 - 1)
          o.box(x + e, y + e, w - 2 * e, h - 2 * e, null, Math.round(from + ((z - from) * (i + 1)) / n))
        }
      },
      /** Moulding: horizontal bands of [height, z] from y down. */
      bands(x, w, y, list, fill) {
        for (const [h, z] of list) {
          o.box(x, y, w, h, fill, z)
          y += h
        }
      },
      /** A cut of the owner's sheet, at depth z (its own light is in the photograph). */
      photo(cell, x, y, w, h, z = 100, { clip, flip, tint, alpha = 1 } = {}) {
        c.save()
        c.scale(K, K)
        if (clip) {
          c.beginPath()
          clip(c)
          c.clip()
        }
        const t = canvas(Math.ceil(w * K), Math.ceil(h * K)),
          g = t.getContext('2d')
        if (flip) {
          g.translate(t.width, 0)
          g.scale(-1, 1)
        }
        g.imageSmoothingQuality = 'high'
        g.drawImage(window.src.facade, ...cell, 0, 0, t.width, t.height)
        if (tint !== undefined) {
          g.globalCompositeOperation = 'multiply'
          g.fillStyle = css(rgb(tint))
          g.fillRect(0, 0, t.width, t.height)
        }
        c.globalAlpha = alpha
        c.drawImage(t, x, y, w, h)
        c.restore()
        o.path(clip ?? ((g) => g.rect(x, y, w, h)), null, z)
      },
      /**
       * Light it from the upper left: slopes, cast shadows and darker recesses. `floor` is the band that repeats up the
       * house, so its shadows wrap round inside it.
       */
      light(floor, strength = 1) {
        const W = w * K,
          H = h * K
        const soft = canvas(W, H),
          sg = soft.getContext('2d')
        sg.filter = 'blur(0.8px)'
        sg.drawImage(depth, 0, 0)
        const z = sg.getImageData(0, 0, W, H).data
        const wide = canvas(W, H),
          wg = wide.getContext('2d')
        wg.filter = 'blur(9px)'
        wg.drawImage(depth, 0, 0)
        const a = wg.getImageData(0, 0, W, H).data
        const [f0, f1] = floor.map((v) => v * K)
        const at = (x, y, from) => {
          if (from >= f0 && from < f1) y = f0 + ((y - f0 + (f1 - f0) * 2) % (f1 - f0))
          else y = Math.max(from >= f1 ? f1 : 0, Math.min(from < f0 ? f0 - 1 : H - 1, y))
          return z[4 * (y * W + ((x + W) % W))]
        }
        shade(c, 0, 0, W, H, (x, y, i, p) => {
          const here = z[4 * i]
          const slope = here - at(x - 1, y - 1, y) + 0.5 * (here - at(x, y - 1, y))
          let cast = 0
          for (let s = 2; s <= 26; s += 2) {
            const over = at(x - (s >> 1), y - s, y) - here - s * 1.5
            if (over > cast) cast = over
          }
          const hollow = Math.max(0, a[4 * i] - here) / 255
          const k = (1 + strength * Math.max(-0.42, Math.min(0.3, slope * 0.028))) * (1 - 0.5 * strength * smooth(0, 10, cast)) * (1 - 0.7 * hollow)
          return [p[0] * k, p[1] * k * 0.995, p[2] * k * (cast > 4 ? 1.03 : 0.98), p[3]]
        })
        return colour
      },
    }
    return o
  }

  const bay = 512 / 3
  const F = { cornice: 96, floor: 160, ground: 192 }
  /** Sash only, whole window with its surround, window under an arch, leaves of the door, shop, balcony. */
  const parts = () => ({
    sash: crop(1, 0, 0.275, 0.165, 0.715, 0.835),
    window: crop(1, 0, 0.2, 0.08, 0.82, 0.92),
    arched: crop(1, 1),
    door: crop(1, 2, 0.2, 0.09, 0.8, 0.975),
    shop: crop(3, 1, 0.08, 0.08, 0.92, 0.94),
    balcony: crop(2, 0),
    cornice: crop(2, 1, 0, 0.08, 1, 0.66),
  })
  const arch = (cx, y0, y1, r) => (g) => {
    g.moveTo(cx - r, y1)
    g.lineTo(cx - r, y0 + r)
    g.arc(cx, y0 + r, r, Math.PI, 0)
    g.lineTo(cx + r, y1)
    g.closePath()
  }
  function rustic(o, y0, y1, fill, z, row = 24, len = 56) {
    for (let y = y0, j = 0; y < y1 - 1; y += row, j++) for (let x = j & 1 ? -len / 2 : 0; x < 512; x += len) o.block(x + 0.8, y + 0.8, len - 1.6, Math.min(row, y1 - y) - 1.6, fill, z, 2.4, 78)
  }
  /** Ring of wedge stones round an arch. */
  function wedges(o, cx, y0, r, fill, z, wide = 11, n = 9) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i * Math.PI) / n + 0.02,
        b = Math.PI + ((i + 1) * Math.PI) / n - 0.02,
        out = r + wide + (i === (n >> 1) ? 5 : 0)
      o.path((g) => {
        g.arc(cx, y0 + r, out, a, b)
        g.arc(cx, y0 + r, r, b, a, true)
        g.closePath()
      }, fill, z + (i === (n >> 1) ? 14 : 0))
    }
  }
  function shopSign(o, x, y, w, text, ink, board) {
    o.box(x, y, w, 15, board, 128)
    const c = o.c
    c.save()
    c.scale(K, K)
    c.font = '700 10.5px Georgia, "DejaVu Serif", serif'
    c.letterSpacing = '2.5px'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = ink
    c.fillText(text, x + w / 2 + 1, y + 8)
    c.restore()
  }
  function plinth(o, fill, z = 124) {
    for (let x = 0; x < 512; x += 64) o.block(x + 0.5, 174, 63, 18, fill, z, 2, 90)
  }
  /** Doorway or shop set in an arch of radius r. */
  function portal(o, cx, top, r, cell, trim, z = 134) {
    wedges(o, cx, top, r, trim, z)
    for (let y = top + r, j = 0; y < 174; y += 20, j++) for (const e of [-1, 1]) {
      const w = j & 1 ? 9 : 14
      o.block(e < 0 ? cx - r - w : cx + r, y, w, Math.min(20, 176 - y) - 1, trim, z, 1.6, 90)
    }
    o.photo(cell, cx - r, top, 2 * r, 186 - top, 40, { clip: arch(cx, top, 186, r) })
    // Bars of the fanlight.
    for (const [x, y, w, h] of [[cx - r, top + r - 2, 2 * r, 4], [cx - 1.2, top + 4, 2.4, r - 4]]) o.box(x, y, w, h, '#4a3a2b', 62)
  }

  const styles = [
    /** Renaissance burgher house of Rynok Square: three bays, corner stones, stone window frames under pediments. */
    function renaissance(o, P) {
      const wall = surface(crop(0, 0), 240, 0xfffaf0, 0.45),
        stone = surface(crop(2, 3, 0, 0.1, 0.45, 0.6), 200, 0xfff4e0, 0.55),
        rough = surface(crop(0, 2, 0, 0.05, 0.7, 0.45), 260, 0xfff0d8, 0.25)
      o.box(0, 0, 512, 448, wall, 100)
      // Attic of blind niches between scrolls, then the cornice.
      o.box(0, 0, 512, 58, stone, 104)
      o.bands(0, 512, 0, [[3, 150], [4, 136], [4, 118]], stone)
      for (let k = 0; k < 12; k++) {
        const x = (k + 0.5) * (512 / 12)
        o.path(arch(x, 17, 50, 12), stone, 70)
        o.path(arch(x, 23, 50, 5), wall, 96)
        o.block(x + 512 / 24 - 4, 12, 8, 42, stone, 140, 2)
      }
      o.bands(0, 512, 54, [[4, 160], [5, 178], [4, 160], [4, 140], [3, 120]], stone)
      for (let x = 3; x < 512; x += 10.667) o.box(x, 74, 6, 6, stone, 138)
      o.bands(0, 512, 82, [[8, 108], [3, 128], [3, 116]], stone)
      // Storey.
      const Y = 96
      for (let j = 0; j < 8; j++) for (const e of [0, 1]) {
        const w = j & 1 ? 20 : 30
        o.block(e ? 512 - w : 0, Y + j * 20 + 0.7, w, 18.6, stone, 124, 2)
      }
      for (let b = 0; b < 3; b++) {
        const cx = (b + 0.5) * bay
        o.box(cx - 42, Y + 30, 84, 112, stone, 122)
        o.box(cx - 36, Y + 36, 72, 104, stone, 112)
        o.photo(P.sash, cx - 31, Y + 40, 62, 98, 56)
        o.bands(cx - 47, 94, Y + 24, [[2.5, 160], [3, 146], [2.5, 130]], stone)
        if (b === 1) o.path((g) => g.ellipse(cx, Y + 25, 45, 17, 0, Math.PI, 0), stone, 150)
        else o.path((g) => (g.moveTo(cx - 47, Y + 25), g.lineTo(cx, Y + 6), g.lineTo(cx + 47, Y + 25), g.closePath()), stone, 150)
        if (b === 1) o.path((g) => g.ellipse(cx, Y + 23.5, 34, 11, 0, Math.PI, 0), stone, 116)
        else o.path((g) => (g.moveTo(cx - 34, Y + 23), g.lineTo(cx, Y + 11), g.lineTo(cx + 34, Y + 23), g.closePath()), stone, 116)
        o.path((g) => g.arc(cx, Y + 19.5, 3.2, 0, 7), stone, 140)
        o.bands(cx - 47, 94, Y + 139, [[4, 156], [3, 134]], stone)
        for (const e of [-1, 1]) o.block(cx + e * 36 - 5, Y + 146, 10, 7, stone, 134, 2)
      }
      o.bands(0, 512, Y + 153, [[2, 126], [3, 140], [2, 118]], stone)
      // Ground floor: rusticated stone, a doorway and two vaulted shops.
      const G = 256
      const low = relief(512, F.ground)
      rustic(low, 0, 176, rough, 112)
      low.bands(0, 512, 0, [[4, 150], [4, 130]], stone)
      plinth(low, rough)
      portal(low, bay * 0.5, 34, 45, P.shop, stone)
      portal(low, bay * 1.5, 34, 36, P.door, stone, 146)
      portal(low, bay * 2.5, 34, 45, P.shop, stone)
      shopSign(low, bay * 0.5 - 44, 13, 88, 'КАВА', '#f3e7c8', '#33291f')
      shopSign(low, bay * 2.5 - 44, 13, 88, 'КНИГИ', '#f3e7c8', '#24352c')
      o.c.drawImage(low.light([-2, -1]), 0, G * K)
      return G
    },
    /** The Black House: smoke-dark sandstone in diamond blocks, carved window frames, a sculpted attic. */
    function black(o, P) {
      const dark = surface(crop(0, 2, 0, 0.05, 0.7, 0.45), 220, 0x6d6862, 0.2),
        carved = surface(crop(0, 2, 0, 0.55, 0.7, 0.95), 180, 0x8b847a, 0.2)
      o.box(0, 0, 512, 448, dark, 100)
      o.bands(0, 512, 0, [[4, 150], [4, 130]], carved)
      for (let k = 0; k < 9; k++) {
        const x = (k + 0.5) * (512 / 9)
        // Scrolls and small figures along the attic.
        o.block(x - 20, 14, 40, 34, carved, 116, 3)
        o.path((g) => g.arc(x, 24, 6, 0, 7), carved, 160)
        o.path((g) => (g.moveTo(x - 10, 47), g.quadraticCurveTo(x, 22, x + 10, 47), g.closePath()), carved, 150)
        for (const e of [-1, 1]) o.path((g) => g.arc(x + e * 14, 40, 5, 0, 7), carved, 142)
        o.block(x + 512 / 18 - 5, 10, 10, 42, carved, 150, 2)
      }
      o.bands(0, 512, 54, [[4, 160], [6, 184], [4, 162], [4, 138], [3, 118]], carved)
      for (let x = 4; x < 512; x += 16) o.block(x, 75, 9, 10, carved, 146, 2)
      o.bands(0, 512, 88, [[3, 126], [5, 110]], carved)
      const Y = 96
      for (let j = 0; j < 8; j++) for (let x = j & 1 ? -21.33 : 0; x < 512; x += 42.667) o.diamond(x + 0.6, Y + j * 20 + 0.6, 41.4, 18.8, dark, 138)
      for (let b = 0; b < 3; b++) {
        const cx = (b + 0.5) * bay
        o.box(cx - 47, Y + 18, 94, 128, carved, 116)
        for (const e of [-1, 1]) {
          // Half columns with carved bands.
          for (let i = 0; i < 4; i++) o.box(cx + e * 40 - 6 + i, Y + 32, 12 - 2 * i, 106, carved, 132 + i * 9)
          for (const y of [34, 62, 90, 118]) o.block(cx + e * 40 - 7, Y + y, 14, 7, carved, 172, 2, 130)
          o.block(cx + e * 40 - 8, Y + 134, 16, 8, carved, 166, 2)
        }
        o.photo(P.sash, cx - 31, Y + 34, 62, 104, 46, { tint: 0xe9e6e0 })
        o.bands(cx - 52, 104, Y + 16, [[3, 178], [4, 160], [4, 140], [3, 122]], carved)
        for (let x = cx - 40; x <= cx + 40; x += 16) o.path((g) => g.arc(x, Y + 11, 5, 0, 7), carved, 150)
        o.bands(cx - 51, 102, Y + 140, [[4, 168], [4, 142]], carved)
      }
      const G = 256,
        low = relief(512, F.ground)
      for (let j = 0; j < 8; j++) for (let x = j & 1 ? -25.6 : 0; x < 512; x += 51.2) low.diamond(x + 0.6, j * 22.5 + 0.6, 50, 21.3, dark, 136)
      low.bands(0, 512, 0, [[4, 156], [5, 136], [3, 118]], carved)
      plinth(low, dark, 130)
      portal(low, bay * 0.5, 36, 42, P.shop, carved, 150)
      portal(low, bay * 1.5, 30, 38, P.door, carved, 156)
      portal(low, bay * 2.5, 36, 42, P.shop, carved, 150)
      o.c.drawImage(low.light([-2, -1], 1.25), 0, G * K)
      return G
    },
    /** Secession house (Doroshenka): smooth plaster, flat ribs with wreaths, a majolica frieze, curved grilles. */
    function secession(o, P) {
      const wall = surface(crop(0, 0, 0.35, 0, 1, 0.6), 300, 0xfffbf2, 0.7),
        trim = surface(crop(0, 0, 0.4, 0, 1, 0.5), 200, 0xffffff, 0.8)
      o.box(0, 0, 512, 448, wall, 100)
      const majolica = (x, y, w, h, z = 112) => {
        o.box(x - 1.5, y - 1.5, w + 3, h + 3, trim, z + 12)
        o.box(x, y, w, h, '#2f7c78', z)
        const n = Math.max(1, Math.round(w / h))
        for (let i = 0; i < n; i++) {
          const cx = x + ((i + 0.5) * w) / n,
            cy = y + h / 2,
            r = h * 0.4
          o.path((g) => g.arc(cx, cy, r, 0, 7), '#d9b45a', z)
          for (let p = 0; p < 6; p++) o.path((g) => g.ellipse(cx + Math.cos(p * 1.047) * r * 0.55, cy + Math.sin(p * 1.047) * r * 0.55, r * 0.36, r * 0.22, p * 1.047, 0, 7), '#f4efe2', z)
          o.path((g) => g.arc(cx, cy, r * 0.25, 0, 7), '#8c3f33', z)
        }
      }
      // Wavy attic, deep eaves on flat brackets, majolica between them.
      o.box(0, 0, 512, 30, trim, 108)
      o.bands(0, 512, 0, [[3, 146], [4, 126]], trim)
      for (let b = 0; b < 3; b++) o.path((g) => (g.moveTo(b * bay + 20, 28), g.quadraticCurveTo((b + 0.5) * bay, -6, (b + 1) * bay - 20, 28), g.closePath()), trim, 124)
      o.bands(0, 512, 27, [[4, 172], [7, 196], [4, 176], [3, 150]], trim)
      for (let k = 0; k < 12; k++) {
        const x = ((k + 0.5) * 512) / 12
        o.block(x - 5, 45, 10, 30, trim, 168, 2.5)
        o.block(x - 5, 45, 10, 10, trim, 186, 2, 160)
        majolica(x + 512 / 24 - 13, 52, 26, 13)
      }
      o.bands(0, 512, 82, [[3, 128], [3, 116]], trim)
      const Y = 96
      for (let b = 0; b <= 3; b++) {
        // Ribs between the bays; half of one on either end.
        const x = b * bay
        o.box(x - 11, Y, 22, 160, trim, 116)
        for (const e of [-6, 0, 6]) o.box(x + e - 1, Y, 2, 160, trim, 104)
        o.path((g) => (g.arc(x, Y + 22, 9, 0, 7), g.moveTo(x + 5, Y + 22), g.arc(x, Y + 22, 5, 0, 7)), trim, 146)
        for (const e of [-4, 0, 4]) o.box(x + e - 1, Y + 31, 2, 30 - Math.abs(e) * 2, trim, 138)
      }
      for (let b = 0; b < 3; b++) {
        const cx = (b + 0.5) * bay
        majolica(cx - 40, Y + 7, 80, 13)
        if (b === 1) {
          // The balcony cut from the sheet, on a bellied slab.
          o.box(cx - 40, Y + 26, 80, 120, trim, 116)
          o.photo(P.sash, cx - 33, Y + 31, 66, 120, 54)
          o.photo(crop(2, 0, 0.06, 0.34, 0.94, 0.98), cx - 66, Y + 84, 132, 72, 150, {
            clip: (g) => (g.rect(cx - 62, Y + 86, 124, 39), g.moveTo(cx - 66, Y + 125), g.lineTo(cx + 66, Y + 125), g.quadraticCurveTo(cx + 40, Y + 152, cx, Y + 152), g.quadraticCurveTo(cx - 40, Y + 152, cx - 66, Y + 125)),
          })
          continue
        }
        const head = (r) => (g) => (g.moveTo(cx - r, Y + 142), g.lineTo(cx - r, Y + 50), g.bezierCurveTo(cx - r, Y + 26, cx + r, Y + 26, cx + r, Y + 50), g.lineTo(cx + r, Y + 142), g.closePath())
        o.path(head(43), trim, 126)
        o.path(head(37), trim, 112)
        o.photo(P.sash, cx - 32, Y + 34, 64, 104, 54, { clip: head(32) })
        o.path((g) => g.ellipse(cx, Y + 32, 9, 7, 0, 0, 7), trim, 156)
        o.bands(cx - 46, 92, Y + 138, [[4, 154], [3, 130]], trim)
        for (const e of [-24, 0, 24]) o.block(cx + e - 5, Y + 145, 10, 8, trim, 124, 2)
      }
      const G = 256,
        low = relief(512, F.ground),
        rough = surface(crop(0, 0, 0.3, 0, 1, 0.5), 240, 0xe6ddcc, 0.4)
      for (let y = 0; y < 176; y += 16) low.block(-4, y + 0.7, 520, 14.6, rough, 112, 2, 84)
      low.bands(0, 512, 0, [[4, 150], [4, 128]], trim)
      plinth(low, surface(crop(0, 2, 0, 0.05, 0.7, 0.45), 200, 0x9a948c, 0.2))
      const oval = (cx, r, y0) => (g) => (g.moveTo(cx - r, 188), g.lineTo(cx - r, y0 + 26), g.bezierCurveTo(cx - r, y0 - 8, cx + r, y0 - 8, cx + r, y0 + 26), g.lineTo(cx + r, 188), g.closePath())
      for (const [b, cell, r, text] of [[0, P.shop, 66, 'ЦУКЕРНЯ'], [1, P.door, 34], [2, P.shop, 66, 'КВІТИ']]) {
        const cx = (b + 0.5) * bay
        low.path(oval(cx, r + 7, 30), trim, 132)
        low.photo(cell, cx - r, 37, 2 * r, 151, 44, { clip: oval(cx, r, 38) })
        if (text) shopSign(low, cx - 58, 14, 116, text, '#f6ecd0', '#23463f')
        else {
          low.box(cx - r, 70, 2 * r, 3.5, '#4a3524', 66)
          low.path((g) => g.arc(cx, 28, 8, 0, 7), trim, 160)
        }
      }
      o.c.drawImage(low.light([-2, -1]), 0, G * K)
      return G
    },
    /** Historicism (Pekarska, Horodotska): banded walls, arched windows, an iron balcony, a bracketed cornice. */
    function historicism(o, P) {
      const wall = surface(crop(1, 1, 0, 0.6, 0.17, 0.9), 160, 0xffffff, 0.4),
        stone = surface(crop(2, 3, 0, 0.1, 0.45, 0.6), 200, 0xfff6e6, 0.6)
      o.box(0, 0, 512, 448, wall, 100)
      for (let b = 0; b < 3; b++) o.photo(P.cornice, b * bay, 0, bay + 0.5, 96, 100, { flip: b === 1 })
      const Y = 96
      for (let b = 0; b < 3; b++)
        if (b === 1) o.photo(P.balcony, b * bay, Y - 4, bay + 0.5, 164, 100)
        else o.photo(P.arched, b * bay, Y, bay + 0.5, 160, 100, { flip: b === 2 })
      for (let b = 0; b <= 3; b++) {
        const x = b * bay
        for (let j = 0; j < 8; j++) o.block(x - 13, Y + j * 20 + 0.7, 26, 18.6, stone, 122, 2)
      }
      const G = 256,
        low = relief(512, F.ground),
        rough = surface(crop(2, 3, 0, 0.1, 0.45, 0.6), 220, 0xf3e7d4, 0.5)
      rustic(low, 0, 176, rough, 122, 22, 64)
      low.bands(0, 512, 0, [[4, 156], [5, 136], [3, 118]], stone)
      plinth(low, surface(crop(0, 2, 0, 0.05, 0.7, 0.45), 200, 0xb8b0a4, 0.2))
      // Carriage gate in the middle, a shop and a window either side.
      portal(low, bay * 1.5, 26, 46, P.door, stone, 146)
      low.box(bay * 0.5 - 66, 34, 132, 142, stone, 136)
      low.photo(P.shop, bay * 0.5 - 60, 40, 120, 146, 52)
      shopSign(low, bay * 0.5 - 62, 14, 124, 'ПЕКАРНЯ', '#f7ecd2', '#5a2f22')
      for (const e of [-34, 34]) {
        const cx = bay * 2.5 + e
        low.box(cx - 29, 46, 58, 100, stone, 134)
        low.photo(P.sash, cx - 23, 52, 46, 88, 52)
        low.bands(cx - 32, 64, 38, [[3, 160], [4, 144], [3, 124]], stone)
        low.bands(cx - 31, 62, 142, [[4, 156], [3, 130]], stone)
      }
      o.c.drawImage(low.light([-2, -1]), 0, G * K)
      return G
    },
  ]

  /** Four styles, the owner's roof tiles in place of brick and plain plaster for landmarks and side walls. */
  window.paint.lvivFacades = () => {
    const f = L.facades,
      c = canvas(f.size * K, f.size * K),
      ctx = c.getContext('2d'),
      P = parts()
    styles.forEach((paint, k) => {
      const [X, Y] = f.styles[k],
        o = relief(512, 448),
        ground = canvas(1024, F.ground * K)
      const draw = o.c.drawImage.bind(o.c)
      // The ground floor is lit on its own; it is laid in after the light on the upper part.
      let low
      o.c.drawImage = (img, ...a) => (a.length === 2 && img.height === ground.height ? (low = img) : draw(img, ...a))
      const G = paint(o, P)
      const lit = o.light([F.cornice, F.cornice + F.floor], k === 1 ? 1.25 : 1)
      ctx.drawImage(lit, 0, 0, 1024, G * K, X * K, Y * K, 1024, G * K)
      ctx.drawImage(low, X * K, (Y + G) * K)
    })
    // Soot and rain: a little darker under ledges and at the foot, uneven over each style.
    f.styles.forEach(([X, Y], k) => {
      const blot = fbm(1024, 896, 6, 5, 4, 210 + k),
        streak = fbm(1024, 896, 90, 3, 3, 220 + k)
      for (const [y0, h] of [[0, F.cornice], [F.cornice, F.floor], [F.cornice + F.floor, F.ground]])
        shade(ctx, X * K, (Y + y0) * K, 1024, h * K, (x, y, i, p) => {
          // The storey repeats: its stains fade out at both edges.
          const edge = y0 === F.cornice ? smooth(0, 60, y) * smooth(0, 60, h * K - 1 - y) : 1
          const n = 1 + edge * (0.16 * (blot[i] - 0.5) - 0.13 * smooth(0.55, 0.8, streak[i]))
          return [p[0] * n, p[1] * n, p[2] * n * 0.99, 1]
        })
    })
    const [bx, by, bw, bh] = f.brick.map((v) => v * K)
    ctx.fillStyle = surface(crop(2, 2, 0, 0.02, 0.98, 0.98), 512, 0xffffff)
    ctx.save()
    ctx.translate(bx, by)
    ctx.fillRect(0, 0, bw, bh)
    ctx.restore()
    const [px, py, pw, ph] = f.plaster.map((v) => v * K)
    ctx.save()
    ctx.translate(px, py)
    ctx.fillStyle = surface(crop(0, 0), 512, 0xfffcf4, 0.55)
    ctx.fillRect(0, 0, pw, ph)
    ctx.restore()
    return { 'lviv-facades': c }
  }

  /** 512 px = 2.56 m of road: rows of worn basalt setts, about 17 by 13 cm, in running bond. */
  window.paint.lvivSetts = () => {
    const S = 512,
      rows = 20,
      cols = 15
    const wobble = fbm(S, S, 14, 14, 3, 301),
      wobble2 = fbm(S, S, 14, 14, 3, 302),
      grain = fbm(S, S, 128, 128, 2, 303),
      dirt = fbm(S, S, 3, 3, 4, 304)
    const c = canvas(S, S),
      height = new Float32Array(S * S),
      ids = new Int32Array(S * S)
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const i = y * S + x
        const v = (((y + (wobble[i] - 0.5) * 12 + S) % S) / S) * rows,
          r = Math.floor(v) % rows
        // Stones of a row differ in length: their joints move by a hash.
        const u = (((x + (wobble2[i] - 0.5) * 10 + S) % S) / S) * cols + (r & 1 ? 0.5 : 0)
        let k = Math.floor(u),
          f = u - k
        const left = (hash(r * 64 + ((k + cols) % cols), 9) - 0.5) * 0.5,
          right = (hash(r * 64 + ((k + 1) % cols), 9) - 0.5) * 0.5
        let a = f - left,
          b = 1 + right - f
        if (a < 0) (k--, (b = -a), (a = 0.6))
        else if (b < 0) (k++, (a = -b), (b = 0.6))
        const fy = v - Math.floor(v)
        const e = Math.min(Math.min(a, b) * 34, Math.min(fy, 1 - fy) * 25.6)
        ids[i] = r * 64 + ((k + cols) % cols)
        height[i] = smooth(0.2, 5, e) + 0.12 * grain[i]
      }
    pixels(c.getContext('2d'), 0, 0, S, S, (x, y, i) => {
      const h = height[i],
        up = height[(((y - 2 + S) % S) * S + ((x - 2 + S) % S))]
      const t = hash(ids[i], 5),
        tone = 0.36 + 0.13 * t + (t > 0.9 ? 0.06 : 0)
      const stone = smooth(0.08, 0.42, h)
      const lit = 1 + Math.max(-0.35, Math.min(0.35, (h - up) * 0.9))
      const k = (0.82 + 0.34 * dirt[i]) * (0.86 + 0.28 * grain[i]) * lit
      const warm = hash(ids[i], 6)
      const s = [tone * (1 + 0.08 * warm), tone * (1.0 + 0.02 * warm), tone * (1.03 - 0.1 * warm)]
      const joint = [0.26, 0.245, 0.22]
      return s.map((q, j) => Math.min(1, mix(joint[j] * (0.8 + 0.5 * grain[i]), q * k, stone)))
    })
    return { 'lviv-setts': c }
  }
  const haze = rgb(0xc4d0db)
  /** Layer painted on its own, then hazed: `amount` everywhere, more towards the bottom. */
  function layer(ctx, w, h, amount, low, draw) {
    const c = canvas(w, h),
      g = c.getContext('2d')
    draw(g)
    // Weathered and sun-bleached: patchy tone, less colour than the plain fills.
    const worn = fbm(w, h, 180, 90, 3, 501),
      patch = fbm(w, h, 34, 18, 3, 502)
    shade(g, 0, 0, w, h, (x, y, i, p) => {
      if (!p[3]) return p
      const m = (p[0] + p[1] + p[2]) / 3,
        n = (0.74 + 0.36 * worn[i]) * (0.84 + 0.3 * patch[i])
      p = [mix(p[0], m, 0.2) * n, mix(p[1], m, 0.2) * n, mix(p[2], m, 0.2) * n, p[3]]
      const t = amount + (1 - amount) * low * smooth(h * 0.72, h, y)
      return [mix(p[0], haze[0], t), mix(p[1], haze[1], t), mix(p[2], haze[2], t), p[3]]
    })
    ctx.drawImage(c, 0, 0)
  }
  /** A block with a lit and a shaded side. */
  function mass(g, x, y0, w, y1, tone, split = 0.62) {
    const c = rgb(tone)
    g.fillStyle = css(c)
    g.fillRect(x, y0, w * split, y1 - y0)
    g.fillStyle = css(c.map((v) => v * 0.72))
    g.fillRect(x + w * split, y0, w * (1 - split), y1 - y0)
  }
  function spire(g, x, y0, y1, r, tone, curve = 0) {
    const c = rgb(tone)
    for (const [e, k] of [[-1, 1], [1, 0.66]]) {
      g.fillStyle = css(c.map((v) => v * k))
      g.beginPath()
      g.moveTo(x, y0)
      g.quadraticCurveTo(x + e * r * curve, mix(y0, y1, 0.45), x + e * r, y1)
      g.lineTo(x, y1)
      g.fill()
    }
  }
  function cupola(g, x, y, rx, ry, tone) {
    const c = rgb(tone),
      f = g.createRadialGradient(x - rx * 0.4, y - ry * 0.55, 1, x, y, rx * 1.25)
    f.addColorStop(0, css(c.map((v) => Math.min(1, v * 1.35))))
    f.addColorStop(0.5, css(c))
    f.addColorStop(1, css(c.map((v) => v * 0.6)))
    g.fillStyle = f
    g.beginPath()
    g.ellipse(x, y, rx, ry, 0, Math.PI, 0)
    g.fill()
  }
  function slits(g, x, w, y0, y1, n, step, tone = 'rgba(38,44,56,0.7)') {
    g.fillStyle = tone
    for (let y = y0; y < y1; y += step) for (let i = 0; i < n; i++) g.fillRect(x + ((i + 0.5) * w) / n - 1.6, y, 3.2, step * 0.5)
  }
  const cross = (g, x, y) => ((g.fillStyle = '#c8a24a'), g.fillRect(x - 0.9, y - 14, 1.8, 14), g.fillRect(x - 4, y - 10.5, 8, 1.6))
  /** The old town's towers, at x with their feet at y (twice the shipped size). */
  const towers = {
    hall(g, x, y) {
      mass(g, x - 70, y - 78, 140, y, 0xe0d6bd)
      slits(g, x - 66, 132, y - 68, y - 10, 13, 22)
      mass(g, x - 19, y - 210, 38, y - 70, 0xe6dcc4)
      slits(g, x - 12, 24, y - 190, y - 90, 2, 30)
      g.fillStyle = '#f7f3e6'
      g.beginPath()
      g.arc(x - 4, y - 196, 8, 0, 7)
      g.fill()
      g.fillStyle = '#b9ae96'
      g.fillRect(x - 23, y - 214, 46, 6)
      mass(g, x - 14, y - 236, 28, y - 214, 0xe0d6bd)
      spire(g, x, y - 256, y - 236, 16, 0x7f9c8c)
      g.fillStyle = '#444b52'
      g.fillRect(x - 1, y - 282, 2, 28)
      g.fillStyle = '#3f7fc4'
      g.fillRect(x + 1, y - 281, 13, 4)
      g.fillStyle = '#e3c23c'
      g.fillRect(x + 1, y - 277, 13, 4)
    },
    latin(g, x, y) {
      mass(g, x - 17, y - 176, 34, y, 0xb9a888)
      slits(g, x - 12, 24, y - 164, y - 60, 2, 34)
      cupola(g, x, y - 176, 19, 20, 0x5f8a78)
      mass(g, x - 7, y - 214, 14, y - 192, 0xc9b894)
      spire(g, x, y - 250, y - 212, 10, 0x5f8a78, 0.9)
      cross(g, x, y - 248)
      spire(g, x + 84, y - 104, y - 70, 60, 0xa85a42)
      mass(g, x + 24, y - 70, 120, y, 0xc4b392)
    },
    dominican(g, x, y) {
      mass(g, x - 62, y - 74, 124, y, 0xd3c6a6)
      mass(g, x - 44, y - 104, 88, y - 74, 0xdccfb0)
      slits(g, x - 42, 84, y - 98, y - 78, 8, 24)
      cupola(g, x, y - 102, 49, 58, 0x6b9583)
      mass(g, x - 9, y - 178, 18, y - 156, 0xdccfb0)
      cupola(g, x, y - 176, 11, 13, 0x6b9583)
      cross(g, x, y - 188)
    },
    korniakt(g, x, y) {
      mass(g, x - 17, y - 170, 34, y, 0xa99674)
      slits(g, x - 14, 28, y - 160, y - 20, 3, 38)
      for (const t of [170, 128, 86]) ((g.fillStyle = '#cbb88f'), g.fillRect(x - 19, y - t, 38, 4))
      cupola(g, x, y - 170, 17, 16, 0x48665c)
      mass(g, x - 6, y - 196, 12, y - 184, 0xbba880)
      spire(g, x, y - 226, y - 194, 8, 0x48665c, 0.8)
      for (const e of [-15, 15]) spire(g, x + e, y - 186, y - 170, 3.5, 0xbba880)
      cross(g, x, y - 224)
    },
    bernardine(g, x, y) {
      mass(g, x + 14, y - 72, 100, y, 0xcdbd9c)
      spire(g, x + 64, y - 112, y - 70, 54, 0xa5553c)
      mass(g, x - 14, y - 150, 28, y, 0xc6b594)
      slits(g, x - 9, 18, y - 140, y - 40, 1, 34)
      cupola(g, x, y - 150, 16, 18, 0x4f7668)
      spire(g, x, y - 200, y - 160, 7, 0x4f7668, 0.7)
      cross(g, x, y - 198)
    },
    olha(g, x, y) {
      for (const [o, t, w] of [[60, 236, 26], [-22, 206, 24], [22, 206, 24]]) {
        mass(g, x + o - w / 2, y - t * 0.55, w, y, 0xb3a68e)
        slits(g, x + o - w / 2 + 3, w - 6, y - t * 0.52, y - 30, 2, 40)
        spire(g, x + o, y - t, y - t * 0.55, w * 0.58, 0x58636d)
        cross(g, x + o, y - t + 2)
      }
      mass(g, x - 8, y - 70, 140, y, 0xb9ac94)
      spire(g, x + 100, y - 108, y - 68, 40, 0x59646e)
    },
    opera(g, x, y) {
      mass(g, x - 66, y - 62, 132, y, 0xddd2b6)
      slits(g, x - 62, 124, y - 54, y - 8, 12, 24)
      cupola(g, x, y - 62, 46, 30, 0x7ea390)
      mass(g, x - 7, y - 104, 14, y - 90, 0x7ea390)
    },
    /** St George's cathedral on its hill: a baroque cube under one lantern dome. */
    george(g, x, y) {
      mass(g, x - 52, y - 60, 104, y, 0xe4d9be)
      mass(g, x - 24, y - 100, 48, y - 60, 0xe9dfc6)
      slits(g, x - 20, 40, y - 94, y - 66, 3, 28)
      cupola(g, x, y - 100, 27, 30, 0x5d8f80)
      mass(g, x - 6, y - 144, 12, y - 128, 0xe9dfc6)
      cupola(g, x, y - 143, 8, 10, 0x5d8f80)
      cross(g, x, y - 152)
    },
  }
  /** A row of old-town houses: pastel walls, red tiled or sheet-iron roofs, chimneys and dormers; it wraps round. */
  function row(g, w, y, size, seed, roofTiles) {
    const r = rng(seed),
      walls = [0xe2cfa4, 0xd9b995, 0xdcd8c6, 0xd3a98c, 0xcfd3bd, 0xe6dfcf, 0xc9b79a, 0xd8c3b6],
      roofs = [0xb65a3e, 0xa84f38, 0xc06a48, 0x9b4a37, 0x8a8f92, 0xb0573c, 0x6f8a80]
    let x = -size * 0.4
    while (x < w) {
      const bw = size * (0.8 + 0.9 * r()),
        bh = size * (0.62 + 0.5 * r()),
        rh = size * (0.32 + 0.22 * r()),
        top = y - bh,
        wall = walls[Math.floor(r() * walls.length)],
        roof = roofs[Math.floor(r() * roofs.length)],
        gable = r() < 0.28
      const c = rgb(wall),
        shadeSide = r() < 0.5
      const f = g.createLinearGradient(0, top, 0, y)
      f.addColorStop(0, css(c.map((v) => v * (shadeSide ? 0.78 : 1))))
      f.addColorStop(1, css(c.map((v) => v * (shadeSide ? 0.6 : 0.84))))
      g.fillStyle = f
      g.fillRect(x, top, bw, bh + 4)
      g.beginPath()
      if (gable) (g.moveTo(x - 2, top), g.lineTo(x + bw / 2, top - rh * 1.25), g.lineTo(x + bw + 2, top))
      else (g.moveTo(x - 3, top + 2), g.lineTo(x + size * 0.18, top - rh), g.lineTo(x + bw - size * 0.18, top - rh), g.lineTo(x + bw + 3, top + 2))
      if (gable) {
        g.fillStyle = f
        g.fill()
        g.lineWidth = size * 0.05
        g.strokeStyle = css(rgb(roof))
        g.stroke()
      } else {
        g.save()
        g.clip()
        g.fillStyle = css(rgb(roof))
        g.fillRect(x - 4, top - rh, bw + 8, rh + 4)
        if (roof !== 0x8a8f92 && roof !== 0x6f8a80) {
          g.globalAlpha = 0.55
          g.fillStyle = roofTiles
          g.fillRect(x - 4, top - rh, bw + 8, rh + 4)
          g.globalAlpha = 1
        }
        const s = g.createLinearGradient(0, top - rh, 0, top)
        s.addColorStop(0, 'rgba(255,240,215,0.22)')
        s.addColorStop(1, 'rgba(30,16,12,0.28)')
        g.fillStyle = s
        g.fillRect(x - 4, top - rh, bw + 8, rh + 4)
        g.restore()
        for (let k = 0; k < 2; k++)
          if (r() < 0.6) {
            // Dormer window.
            const dx = x + bw * (0.28 + 0.4 * k),
              dw = size * 0.11,
              dy = top - rh * 0.55
            g.fillStyle = css(c.map((v) => v * 0.95))
            g.fillRect(dx, dy, dw, rh * 0.36)
            g.fillStyle = '#3a4350'
            g.fillRect(dx + dw * 0.2, dy + rh * 0.07, dw * 0.6, rh * 0.24)
            g.fillStyle = css(rgb(roof).map((v) => v * 0.8))
            g.fillRect(dx - 2, dy - 3, dw + 4, 4)
          }
      }
      for (let k = 0; k < 3; k++)
        if (r() < 0.7) {
          const cx = x + bw * (0.2 + 0.6 * r()),
            ch = size * (0.14 + 0.1 * r()),
            cy = top - rh * (gable ? 0.5 : 0.95)
          mass(g, cx, cy - ch, size * 0.09, cy + 4, 0xa8765c)
          g.fillStyle = 'rgba(40,30,26,0.6)'
          g.fillRect(cx - 1, cy - ch - 1, size * 0.09 + 2, 2.4)
        }
      // Cornice and window rows.
      g.fillStyle = css(c.map((v) => Math.min(1, v * 1.12)))
      g.fillRect(x - 1, top, bw + 2, size * 0.035)
      const step = size * 0.17,
        n = Math.max(2, Math.floor(bw / step)),
        ww = (bw / n) * 0.42
      for (let wy = top + size * 0.09; wy < y - size * 0.08; wy += size * 0.235)
        for (let i = 0; i < n; i++) {
          const wx = x + ((i + 0.5) * bw) / n - ww / 2
          g.fillStyle = css(c.map((v) => Math.min(1, v * 1.15)))
          g.fillRect(wx - ww * 0.16, wy - ww * 0.16, ww * 1.32, size * 0.13 + ww * 0.32)
          g.fillStyle = r() < 0.12 ? '#9fb2c4' : `rgb(${46 + r() * 26},${54 + r() * 24},${66 + r() * 22})`
          g.fillRect(wx, wy, ww, size * 0.13)
          if (size > 70) {
            g.fillStyle = 'rgba(235,230,218,0.75)'
            g.fillRect(wx + ww / 2 - 0.7, wy, 1.4, size * 0.13)
            g.fillRect(wx, wy + size * 0.04, ww, 1.2)
          }
        }
      x += bw
    }
    // Yards and gardens below the row, so that nothing behind the town shows through it.
    g.fillStyle = '#5d6650'
    g.fillRect(0, y, w, size * 1.2)
  }
  /** Crowns of trees: lit clumps of leaves. */
  function trees(g, w, y, size, count, seed, spread = 0.6) {
    const r = rng(seed)
    for (let k = 0; k < count; k++) {
      const x = r() * w,
        s = size * (0.6 + 0.6 * r()),
        cy = y - s * 0.3 - r() * size * spread,
        tone = [0.2 + 0.06 * r(), 0.31 + 0.08 * r(), 0.14 + 0.03 * r()]
      for (let i = 0; i < 46; i++) {
        const a = r() * 7,
          d = Math.sqrt(r()) * s * 0.55,
          dx = Math.cos(a) * d,
          dy = Math.sin(a) * d * 0.8,
          l = 0.75 + 0.55 * ((-dx * 0.5 - dy) / s + 0.3) + 0.2 * r()
        g.fillStyle = css(tone.map((v) => Math.min(1, v * l)))
        g.beginPath()
        g.arc(x + dx, cy + dy, s * (0.08 + 0.07 * r()), 0, 7)
        g.fill()
      }
    }
  }
  /** Skyline of the old town seen from the Town Hall's height: High Castle hill, towers over red roofs, clouds. */
  window.paint.lvivSkyline = () => {
    const S = L.skyline,
      W = S.size * K,
      out = canvas(W, W),
      ctx = out.getContext('2d')
    const strip = ([, y, , h], draw) => {
      const c = canvas(W, h * K)
      draw(c.getContext('2d'), h * K)
      ctx.drawImage(c, 0, y * K)
    }
    strip(S.far, (ctx, h) =>
      layer(ctx, W, h, 0.52, 0.8, (g) => {
        const ridge = (x) => h * 0.7 - 34 * Math.sin(x / 300 + 0.6) - 16 * Math.sin(x / 90) - 190 * Math.exp(-(((x - 1240) / 230) ** 2))
        const leaf = fbm(W, h, 160, 40, 3, 401)
        shade(g, 0, 0, W, h, (x, y, i) => {
          const top = ridge(x) - 14 * leaf[i]
          if (y < top) return [0, 0, 0, 0]
          const v = 0.55 + 0.7 * leaf[i]
          return [0.27 * v, 0.38 * v, 0.24 * v, Math.min(1, (y - top) / 2)]
        })
        // High Castle: the round mound with its viewing terrace, and the television mast on the ridge behind it.
        g.fillStyle = '#8d9786'
        g.fillRect(1205, ridge(1240) - 12, 70, 12)
        g.fillStyle = '#6a7078'
        g.fillRect(1239, ridge(1240) - 60, 3, 50)
        g.fillStyle = '#4b83bd'
        g.fillRect(1242, ridge(1240) - 60, 26, 8)
        g.fillStyle = '#d9bd4a'
        g.fillRect(1242, ridge(1240) - 52, 26, 8)
        for (let i = 0; i < 12; i++) {
          g.fillStyle = i & 1 ? '#c9ccd0' : '#a8564c'
          g.fillRect(1520 - (6 - i * 0.4), ridge(1520) - 20 - i * 18, 12 - i * 0.8, 18)
        }
      }),
    )
    strip(S.city, (ctx, h) => {
      const roofTiles = surface(crop(2, 2, 0, 0.02, 0.98, 0.98), 90, 0xffffff)
      // Panel districts on the edge of the plain, then the old town in five rows, each behind less air.
      layer(ctx, W, h, 0.46, 0, (g) => {
        const r = rng(77)
        for (let k = 0; k < 44; k++) {
          const bw = 40 + 70 * r(),
            bh = 24 + 34 * r(),
            x = r() * W
          mass(g, x, h - 470 - bh, bw, h - 430, 0xc6c4be, 0.8)
          slits(g, x, bw * 0.8, h - 466 - bh, h - 450, Math.round(bw / 9), 9, 'rgba(70,80,96,0.5)')
        }
        trees(g, W, h - 438, 46, 150, 78, 0.5)
        towers.george(g, 250, h - 452)
        towers.olha(g, 1690, h - 440)
      })
      layer(ctx, W, h, 0.33, 0, (g) => {
        row(g, W, h - 390, 54, 81, roofTiles)
        trees(g, W, h - 392, 34, 60, 82, 0.4)
        towers.bernardine(g, 1130, h - 392)
        towers.opera(g, 520, h - 386)
      })
      layer(ctx, W, h, 0.23, 0, (g) => {
        towers.latin(g, 800, h - 330)
        towers.dominican(g, 1400, h - 336)
        towers.korniakt(g, 1560, h - 322)
        row(g, W, h - 306, 74, 83, roofTiles)
        towers.hall(g, 1000, h - 300)
        trees(g, W, h - 300, 40, 26, 84, 0.3)
      })
      layer(ctx, W, h, 0.15, 0, (g) => {
        row(g, W, h - 200, 104, 85, roofTiles)
        trees(g, W, h - 196, 62, 16, 86, 0.3)
      })
      layer(ctx, W, h, 0.08, 0.85, (g) => {
        row(g, W, h - 40, 150, 88, roofTiles)
        trees(g, W, h - 30, 90, 22, 87, 0.4)
        g.fillStyle = '#8f9a94'
        g.fillRect(0, h - 40, W, 40)
      })
    })
    strip(S.clouds, (ctx, h) => {
      const n = fbm(W, h, 7, 2, 6, 109),
        d = fbm(W, h, 20, 6, 4, 110)
      pixels(ctx, 0, 0, W, h, (x, y, i) => {
        const a = smooth(0.46, 0.7, n[i] * 0.82 + d[i] * 0.18) * Math.sin((y / h) * Math.PI)
        const v = 0.87 + 0.13 * smooth(1, 0.2, y / h) - 0.05 * d[i]
        return [v, v, Math.min(1, v * 1.02), a]
      })
    })
    return { 'lviv-skyline': out }
  }
})()

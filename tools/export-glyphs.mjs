// Flattens Anybody (wght 900) at its narrowest and widest into matching point lists.
// Both extremes come from one variable font, so point N in one is point N in the other,
// which is what lets the 3D type morph between "under pressure" and "popped".
import * as fontkit from 'fontkit'
import { writeFileSync } from 'node:fs'

const font = fontkit.openSync('node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2')
const axes = font.variationAxes
console.log(axes)
const narrow = font.getVariation({ wght: 900, wdth: axes.wdth.min })
const wide = font.getVariation({ wght: 900, wdth: axes.wdth.max })
const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ.?!'&"
const STEPS = 7
const scale = 1 / font.unitsPerEm

function flatten(path) {
  const contours = []
  let cur = null
  let px = 0, py = 0
  for (const { command, args } of path.commands) {
    if (command === 'moveTo') { cur = [args[0], args[1]]; contours.push(cur); [px, py] = args }
    else if (command === 'lineTo') { cur.push(...args); [px, py] = args }
    else if (command === 'quadraticCurveTo') {
      const [cx, cy, x, y] = args
      for (let i = 1; i <= STEPS; i++) {
        const t = i / STEPS, u = 1 - t
        cur.push(u * u * px + 2 * u * t * cx + t * t * x, u * u * py + 2 * u * t * cy + t * t * y)
      }
      px = x; py = y
    } else if (command === 'bezierCurveTo') throw new Error('cubic')
  }
  return contours.map((c) => c.map((v) => +(v * scale).toFixed(4)))
}

const out = { capHeight: 0, glyphs: {} }
for (const ch of CHARS) {
  const a = narrow.glyphForCodePoint(ch.codePointAt(0))
  const b = wide.glyphForCodePoint(ch.codePointAt(0))
  const ca = flatten(a.path), cb = flatten(b.path)
  const same = ca.length === cb.length && ca.every((c, i) => c.length === cb[i].length)
  if (!same) console.warn('topology mismatch', ch, ca.map((c) => c.length), cb.map((c) => c.length))
  out.glyphs[ch] = { w: [+(a.advanceWidth * scale).toFixed(4), +(b.advanceWidth * scale).toFixed(4)], n: ca, x: cb }
}
const H = out.glyphs.H.n.flat().filter((_, i) => i % 2)
out.capHeight = Math.max(...H)
writeFileSync('src/brand/glyphs.json', JSON.stringify(out))
console.log('cap', out.capHeight, 'P', out.glyphs.P.w, 'O', out.glyphs.O.w, JSON.stringify(out).length)

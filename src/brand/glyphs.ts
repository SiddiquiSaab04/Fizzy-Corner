import data from './glyphs.json'

type Glyph = { w: number[]; n: number[][]; x: number[][] }
export const GLYPHS = data.glyphs as Record<string, Glyph>
export const CAP = data.capHeight
const SPACE = [0.14, 0.36]
const TRACK = [0.006, 0.012]

/** An underscore is a deliberate gap: the space a can stands in. */
const GAP = [0.75, 2.1]

export type Placed = { ch: string; glyph: Glyph; xn: number; xw: number }

/** Lays a line out twice, at minimum and maximum width. Widths exclude trailing tracking. */
export function layoutLine(text: string) {
  let n = 0
  let x = 0
  const placed: Placed[] = []
  for (const ch of text) {
    const glyph = GLYPHS[ch]
    if (!glyph) {
      const s = ch === '_' ? GAP : SPACE
      n += s[0]
      x += s[1]
      continue
    }
    placed.push({ ch, glyph, xn: n, xw: x })
    n += glyph.w[0] + TRACK[0]
    x += glyph.w[1] + TRACK[1]
  }
  return { placed, narrow: n - TRACK[0], wide: x - TRACK[1] }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** SVG path for a line at width `p` (0 narrow, 1 wide). `widths` overrides p per letter. */
export function linePath(text: string, p: number, widths?: number[]) {
  let d = ''
  let x = 0
  let i = 0
  for (const ch of text) {
    const k = widths?.[i++] ?? p
    const g = GLYPHS[ch]
    if (!g) { x += lerp(SPACE[0], SPACE[1], k); continue }
    g.n.forEach((contour, c) => {
      for (let j = 0; j < contour.length; j += 2) {
        const px = x + lerp(contour[j], g.x[c][j], k)
        const py = CAP - lerp(contour[j + 1], g.x[c][j + 1], k)
        d += `${j ? 'L' : 'M'}${px.toFixed(3)} ${py.toFixed(3)}`
      }
      d += 'Z'
    })
    x += lerp(g.w[0], g.w[1], k) + lerp(TRACK[0], TRACK[1], k)
  }
  return { d, width: x }
}

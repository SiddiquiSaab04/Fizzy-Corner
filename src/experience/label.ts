import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace } from 'three'
import { CAP, layoutLine } from '../brand/glyphs'
import { INK } from '../brand/palette'
import { Q } from '../lib/quality'

/**
 * Can artwork, drawn once per flavour into a colour map and a matching finish map.
 * "Metal" inks are translucent lacquer over aluminium; "flat" inks are opaque and matte,
 * so type and seeds sit visibly on top of the shine.
 */
type Finish = 'metal' | 'flat' | 'bare'
type Pen = (color: string, finish?: Finish) => string
type Ctx = CanvasRenderingContext2D

export const LABEL_ASPECT = 6.2832 / 4.4
const TAU = Math.PI * 2

const FINISH: Record<Finish, string> = {
  // r unused, g roughness, b metalness
  metal: 'rgb(0,62,165)',
  flat: 'rgb(0,92,20)',
  bare: 'rgb(0,50,255)',
}

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

/** Fills one line of Anybody into an exact box. The width axis absorbs what it can, scaling does the rest. */
function type(c: Ctx, text: string, x: number, y: number, w: number, h: number) {
  const line = layoutLine(text)
  const sy = h / CAP
  const p = Math.min(1, Math.max(0, (w / sy - line.narrow) / (line.wide - line.narrow)))
  const at = (a: number, b: number) => a + (b - a) * p
  const sx = w / at(line.narrow, line.wide)
  c.beginPath()
  for (const { glyph, xn, xw } of line.placed) {
    const gx = at(xn, xw)
    glyph.n.forEach((pts, k) => {
      for (let i = 0; i < pts.length; i += 2) {
        const px = x + (gx + at(pts[i], glyph.x[k][i])) * sx
        const py = y + h - at(pts[i + 1], glyph.x[k][i + 1]) * sy
        if (i) c.lineTo(px, py)
        else c.moveTo(px, py)
      }
      c.closePath()
    })
  }
  c.fill()
}

/** The logo, rebuilt at label scale: FIZZY over CORNER, with the O inflated. */
function mark(c: Ctx, cx: number, y: number, size: number) {
  const w = size * 1.12
  const h = w * 0.34
  const x = cx - w / 2
  type(c, 'FIZZY', x, y, w, h)
  const y2 = y + h * 1.12
  type(c, 'C', x, y2, w * 0.14, h)
  type(c, 'O', x + w * 0.152, y2, w * 0.27, h)
  type(c, 'RNER', x + w * 0.434, y2, w * 0.566, h)
}

function blob(c: Ctx, x: number, y: number, r: number, wob: number, rand: () => number, n = 7) {
  const rs = Array.from({ length: n }, () => r * (1 - wob + rand() * wob * 2))
  const a0 = rand() * TAU
  const pt = (i: number) => {
    const a = a0 + (i / n) * TAU
    const q = rs[((i % n) + n) % n]
    return [x + Math.cos(a) * q, y + Math.sin(a) * q]
  }
  c.beginPath()
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pt(i), [bx, by] = pt(i + 1)
    if (!i) {
      const [zx, zy] = pt(-1)
      c.moveTo((zx + ax) / 2, (zy + ay) / 2)
    }
    c.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2)
  }
  c.closePath()
  c.fill()
}

function seed(c: Ctx, x: number, y: number, r: number, rot: number) {
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  c.beginPath()
  c.moveTo(0, -r * 1.5)
  c.bezierCurveTo(r * 1.1, -r * 0.2, r * 0.8, r, 0, r)
  c.bezierCurveTo(-r * 0.8, r, -r * 1.1, -r * 0.2, 0, -r * 1.5)
  c.fill()
  c.restore()
}

/** The art is drawn on both faces; x = 0 and x = w are the two halves of the back one. */
const faces = (w: number) => [w * 0.5, 0, w]

function strawberry(c: Ctx, w: number, h: number, ink: Pen) {
  c.fillStyle = ink(INK.shock)
  c.fillRect(0, 0, w, h)
  // One enormous berry per face, so close it stops being fruit and becomes the can.
  for (const cx of faces(w)) {
    c.fillStyle = ink('#FF1738')
    c.beginPath()
    c.moveTo(cx, h * 1.04)
    c.bezierCurveTo(cx - w * 0.16, h * 0.98, cx - w * 0.27, h * 0.5, cx - w * 0.19, h * 0.3)
    c.bezierCurveTo(cx - w * 0.13, h * 0.19, cx - w * 0.05, h * 0.21, cx, h * 0.25)
    c.bezierCurveTo(cx + w * 0.05, h * 0.21, cx + w * 0.13, h * 0.19, cx + w * 0.19, h * 0.3)
    c.bezierCurveTo(cx + w * 0.27, h * 0.5, cx + w * 0.16, h * 0.98, cx, h * 1.04)
    c.fill()
    c.fillStyle = ink(INK.lime, 'flat')
    for (let i = -3; i <= 3; i++) {
      c.save()
      c.translate(cx, h * 0.235)
      c.rotate(i * 0.46)
      c.beginPath()
      c.moveTo(-w * 0.016, 0)
      c.quadraticCurveTo(-w * 0.036, h * 0.07, 0, h * 0.145)
      c.quadraticCurveTo(w * 0.036, h * 0.07, w * 0.016, 0)
      c.fill()
      c.restore()
    }
  }
  const cols = 22
  const step = w / cols
  for (let row = 0; row < 15; row++)
    for (let i = 0; i < cols; i++) {
      const y = h * 0.43 + row * step * 0.88
      if (y > h * 0.99) continue
      c.fillStyle = ink(row % 3 === 0 ? INK.white : INK.acid, 'flat')
      seed(c, (i + (row % 2) * 0.5 + 0.25) * step, y, step * 0.15, 0)
    }
  for (const cx of faces(w)) {
    const tw = w * 0.3
    const x = cx - tw / 2
    c.fillStyle = ink('#8F003F')
    type(c, 'STRAW', x + w * 0.006, h * 0.428, tw, h * 0.27)
    type(c, 'BERRY', x + w * 0.006, h * 0.718, tw, h * 0.15)
    c.fillStyle = ink(INK.acid, 'flat')
    type(c, 'STRAW', x, h * 0.42, tw, h * 0.27)
    type(c, 'BERRY', x, h * 0.71, tw, h * 0.15)
    c.fillStyle = ink(INK.white, 'flat')
    mark(c, cx, h * 0.07, w * 0.13)
  }
}

function pomegranate(c: Ctx, w: number, h: number, ink: Pen) {
  c.fillStyle = ink('#7B22FF')
  c.fillRect(0, 0, w, h)
  // Big blue chambers packed with arils, like a stained-glass cross-section.
  const chambers = [
    [0.13, 0.72, 0.15], [0.38, 0.86, 0.16], [0.63, 0.74, 0.15], [0.88, 0.88, 0.15],
    [0.26, 0.38, 0.12], [0.76, 0.4, 0.12], [0, 0.42, 0.1], [0.5, 0.32, 0.1],
  ]
  for (const [ux, uy, ur] of chambers)
    for (const wrap of [-1, 0, 1]) {
      const x = (ux + wrap) * w
      if (x < -w * 0.2 || x > w * 1.2) continue
      const local = rng(Math.round(ux * 100) + 7)
      const r = ur * w
      const s = r * 0.27
      c.fillStyle = ink(INK.royal)
      blob(c, x, uy * h, r, 0.1, local, 8)
      for (let gy = -4; gy <= 4; gy++)
        for (let gx = -4; gx <= 4; gx++) {
          const ax = (gx + (gy & 1) * 0.5) * s * 1.08
          const ay = gy * s * 0.94
          if (Math.hypot(ax, ay) > r * 0.74) continue
          const pick = local()
          c.fillStyle = ink(pick < 0.45 ? '#FF1F7A' : pick < 0.75 ? INK.magenta : INK.coral, pick < 0.75 ? 'metal' : 'flat')
          blob(c, x + ax, uy * h + ay, s * 0.5, 0.12, local, 6)
          c.fillStyle = ink('#FFC2D6', 'flat')
          blob(c, x + ax - s * 0.14, uy * h + ay - s * 0.16, s * 0.09, 0.2, local, 5)
        }
    }
  for (const cx of faces(w)) {
    const tw = w * 0.29
    const x = cx - tw / 2
    const rows: [string, number, number][] = [['POME', 0.3, 0.13], ['GRAN', 0.45, 0.25], ['ATE', 0.72, 0.16]]
    for (const [word, y, rh] of rows) {
      c.fillStyle = ink('#26007A')
      type(c, word, x + w * 0.007, (y + 0.01) * h, tw, rh * h)
      c.fillStyle = ink(INK.coral, 'flat')
      type(c, word, x, y * h, tw, rh * h)
    }
    c.fillStyle = ink(INK.white, 'flat')
    mark(c, cx, h * 0.07, w * 0.13)
  }
}

function orange(c: Ctx, w: number, h: number, ink: Pen) {
  c.fillStyle = ink('#FF6A00')
  c.fillRect(0, 0, w, h)
  // One wheel of citrus per face, bleeding off the base like a low sun.
  for (const cx of faces(w)) {
    const cy = h * 0.72
    const R = w * 0.245
    const ring = (r: number, col: string, f: Finish = 'metal') => {
      c.fillStyle = ink(col, f)
      c.beginPath()
      c.arc(cx, cy, r, 0, TAU)
      c.fill()
    }
    ring(R, INK.lime, 'flat')
    ring(R * 0.94, '#FF8A00')
    ring(R * 0.87, '#FFF6C9', 'flat')
    const n = 12
    for (let i = 0; i < n; i++) {
      c.fillStyle = ink(i % 2 ? INK.tangerine : INK.acid, i % 2 ? 'metal' : 'flat')
      c.save()
      c.translate(cx, cy)
      c.rotate(((i + 0.5) / n) * TAU)
      const a = TAU / n / 2 - 0.045
      c.beginPath()
      c.moveTo(0, -R * 0.1)
      c.lineTo(Math.sin(-a) * R * 0.74, -Math.cos(a) * R * 0.74)
      c.quadraticCurveTo(0, -R * 0.9, Math.sin(a) * R * 0.74, -Math.cos(a) * R * 0.74)
      c.closePath()
      c.fill()
      c.restore()
    }
  }
  for (const cx of [w * 0.25, w * 0.75])
    for (let i = 0; i < 9; i++) {
      c.fillStyle = ink(i % 2 ? INK.acid : INK.lime, 'flat')
      seed(c, cx + ((i % 3) - 1) * w * 0.03, h * (0.18 + i * 0.085), w * 0.011, (i % 2) * Math.PI)
    }
  for (const cx of faces(w)) {
    const tw = w * 0.3
    const x = cx - tw / 2
    const rows: [string, number, number][] = [['ORA', 0.3, 0.3], ['NGE', 0.625, 0.19]]
    for (const [word, y, rh] of rows) {
      c.fillStyle = ink('#A32A00')
      type(c, word, x + w * 0.007, (y + 0.01) * h, tw, rh * h)
      c.fillStyle = ink('#3A00C9', 'flat')
      type(c, word, x, y * h, tw, rh * h)
    }
    c.fillStyle = ink(INK.white, 'flat')
    mark(c, cx, h * 0.07, w * 0.13)
  }
}

const ART = [strawberry, pomegranate, orange]

export function paint(flavour: number, width: number, mode: 'color' | 'finish') {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.round(width / LABEL_ASPECT)
  const c = canvas.getContext('2d')!
  const ink: Pen = mode === 'color' ? (color) => color : (_, finish = 'metal') => FINISH[finish]
  ART[flavour](c, canvas.width, canvas.height, ink)
  // Bare aluminium shows at the very top and bottom of the print.
  c.fillStyle = ink('#D9DCE3', 'bare')
  c.fillRect(0, 0, canvas.width, canvas.height * 0.018)
  c.fillRect(0, canvas.height * 0.985, canvas.width, canvas.height * 0.015)
  return canvas
}

function texture(canvas: HTMLCanvasElement, srgb: boolean) {
  const t = new CanvasTexture(canvas)
  if (srgb) t.colorSpace = SRGBColorSpace
  t.wrapS = RepeatWrapping
  t.anisotropy = 8
  return t
}

export const canTextures = (flavour: number) => ({
  map: texture(paint(flavour, Q.label, 'color'), true),
  finish: texture(paint(flavour, Q.label / 2, 'finish'), false),
})

/** Wraparound bottle label: name plate only, so the juice does the talking. */
export function bottleLabel(flavour: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 560
  const c = canvas.getContext('2d')!
  const [bg, fg, band] = [
    [INK.acid, INK.shock, INK.red],
    [INK.coral, '#5A14E0', INK.royal],
    [INK.lime, '#FF5A00', '#3A00C9'],
  ][flavour]
  const name = ['STRAWBERRY', 'POMEGRANATE', 'ORANGE'][flavour]
  c.fillStyle = bg
  c.fillRect(0, 0, 1536, 560)
  for (const cx of [384, 1152]) {
    c.fillStyle = fg
    type(c, 'FIZZY', cx - 220, 50, 440, 310)
    c.fillStyle = band
    type(c, name, cx - 220, 395, 440, 105)
  }
  return texture(canvas, true)
}

/**
 * Condensation as a tangent-space normal map, with coverage in alpha. The can shader also uses
 * it to bend the artwork under each bead, so drops behave like little lenses.
 */
export function condensation() {
  const w = Q.drops
  const h = Math.round(w / LABEL_ASPECT)
  const data = new Uint8Array(w * h * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i + 1] = 128
    data[i + 2] = 255
  }
  const rand = rng(9001)
  const k = w / 2048
  const drop = (cx: number, cy: number, r: number, stretch: number) => {
    const ry = r * stretch
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(h - 1, cy + ry); y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const dx = (x - cx) / r
        const dy = (y - cy) / ry
        const d2 = dx * dx + dy * dy
        if (d2 >= 1) continue
        const i = (y * w + (((x % w) + w) % w)) * 4
        const edge = Math.min(1, (1 - d2) * 3)
        const s = 0.82
        data[i] = 128 + dx * s * edge * 127
        data[i + 1] = 128 + dy * s * edge * 127
        data[i + 2] = 255 * Math.sqrt(Math.max(0.1, 1 - d2 * s * s))
        data[i + 3] = 255 * edge
      }
  }
  for (let i = 0; i < 5200; i++) drop(rand() * w, rand() * h, (1.6 + rand() * 2.6) * k, 1)
  for (let i = 0; i < 900; i++) drop(rand() * w, rand() * h, (4 + rand() * 6) * k, 1 + rand() * 0.2)
  for (let i = 0; i < 150; i++) drop(rand() * w, rand() * h, (9 + rand() * 9) * k, 1.1 + rand() * 0.5)
  const t = new DataTexture(data, w, h, RGBAFormat)
  t.wrapS = RepeatWrapping
  t.minFilter = LinearMipmapLinearFilter
  t.magFilter = LinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

/** Cut face of an orange, at a resolution that survives passing right in front of the lens. */
export function citrusFace(size: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')!
  const rand = rng(77)
  c.translate(size / 2, size / 2)
  const R = size / 2
  const disc = (r: number, col: string) => {
    c.fillStyle = col
    c.beginPath()
    c.arc(0, 0, r, 0, TAU)
    c.fill()
  }
  disc(R, '#FF7300')
  disc(R * 0.955, '#FFE9B0')
  disc(R * 0.9, '#FFF3CF')
  const n = 10
  for (let i = 0; i < n; i++) {
    c.save()
    c.rotate((i / n) * TAU + (rand() - 0.5) * 0.05)
    const a = Math.PI / n - 0.028 - rand() * 0.02
    const r1 = R * (0.84 + rand() * 0.025)
    c.beginPath()
    c.moveTo(0, -R * 0.085)
    c.lineTo(-Math.sin(a) * r1 * 0.9, -Math.cos(a) * r1 * 0.9)
    c.quadraticCurveTo(-Math.sin(a * 0.9) * r1, -Math.cos(a * 0.9) * r1, -Math.sin(a * 0.7) * r1, -Math.cos(a * 0.7) * r1)
    c.quadraticCurveTo(0, -r1 * 1.03, Math.sin(a * 0.7) * r1, -Math.cos(a * 0.7) * r1)
    c.quadraticCurveTo(Math.sin(a * 0.9) * r1, -Math.cos(a * 0.9) * r1, Math.sin(a) * r1 * 0.9, -Math.cos(a) * r1 * 0.9)
    c.closePath()
    const g = c.createRadialGradient(0, 0, R * 0.08, 0, 0, r1)
    g.addColorStop(0, '#FFB84A')
    g.addColorStop(0.4, '#FF9A12')
    g.addColorStop(1, '#FF7A00')
    c.fillStyle = g
    c.fill()
    c.clip()
    for (let j = 0; j < 190; j++) {
      const len = R * (0.05 + rand() * 0.1)
      c.save()
      c.rotate((rand() * 2 - 1) * a)
      c.translate(0, -R * (0.12 + Math.sqrt(rand()) * 0.76))
      c.rotate((rand() - 0.5) * 0.35)
      c.globalAlpha = 0.1 + rand() * 0.24
      c.fillStyle = rand() < 0.55 ? '#FFD066' : '#F25C00'
      seed(c, 0, 0, len * 0.42, Math.PI)
      c.globalAlpha = 0.5
      c.fillStyle = '#FFF2B8'
      if (rand() < 0.3) seed(c, -len * 0.08, 0, len * 0.08, Math.PI)
      c.restore()
    }
    c.restore()
  }
  disc(R * 0.05, '#FFF3CF')
  return texture(canvas, true)
}

/**
 * Juice box sleeve. The same three pictures as the cans, recoloured in baby pink, lavender
 * and acid, and run straight around the corners so the boxes tile when they stand together.
 */
export function boxWrap(flavour: number, width: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.round((width * 2.6) / 5.36)
  const c = canvas.getContext('2d')!
  const w = canvas.width
  const h = canvas.height
  const face = w * 0.2985
  const [bg, form, dots, name, shade] = [
    [INK.baby, '#FF1738', INK.acid, INK.shock, '#FFFFFF'],
    [INK.lavender, INK.purple, '#FF1F7A', '#2A0080', INK.baby],
    [INK.acid, '#FF7A00', '#FFF6C9', '#FF3D00', '#FFFFFF'],
  ][flavour]
  c.fillStyle = bg
  c.fillRect(0, 0, w, h)
  const rand = rng(flavour * 37 + 13)
  for (const cx of [w * 0.25, w * 0.75, -w * 0.25, w * 1.25]) {
    // Pictures are centred on the corners between faces.
    const cy = h * 0.8
    const R = w * 0.135
    if (flavour === 2) {
      for (const [k, col] of [[1, INK.lime], [0.92, form], [0.82, dots]] as const) {
        c.fillStyle = col
        c.beginPath()
        c.arc(cx, cy, R * k, 0, TAU)
        c.fill()
      }
      for (let i = 0; i < 10; i++) {
        c.save()
        c.translate(cx, cy)
        c.rotate((i / 10) * TAU)
        c.fillStyle = i % 2 ? '#FFA51F' : '#FF8A00'
        c.beginPath()
        c.moveTo(0, -R * 0.1)
        c.lineTo(-R * 0.2, -R * 0.66)
        c.quadraticCurveTo(0, -R * 0.86, R * 0.2, -R * 0.66)
        c.closePath()
        c.fill()
        c.restore()
      }
    } else {
      c.fillStyle = form
      blob(c, cx, cy, R, 0.07, rand, 8)
      for (let gy = -4; gy <= 4; gy++)
        for (let gx = -4; gx <= 4; gx++) {
          const ax = (gx + (gy & 1) * 0.5) * R * 0.27
          const ay = gy * R * 0.25
          if (Math.hypot(ax, ay) > R * 0.78) continue
          c.fillStyle = dots
          if (flavour === 0) seed(c, cx + ax, cy + ay, R * 0.05, 0)
          else blob(c, cx + ax, cy + ay, R * 0.12, 0.12, rand, 6)
        }
      if (flavour === 0) {
        c.fillStyle = '#4FD11E'
        for (let i = -2; i <= 2; i++) {
          c.save()
          c.translate(cx, cy - R * 0.95)
          c.rotate(i * 0.62)
          c.beginPath()
          c.moveTo(-R * 0.07, 0)
          c.quadraticCurveTo(-R * 0.17, R * 0.25, 0, R * 0.5)
          c.quadraticCurveTo(R * 0.17, R * 0.25, R * 0.07, 0)
          c.fill()
          c.restore()
        }
      }
    }
  }
  const rows = (
    [
      [['STRAW', 0.3, 0.25], ['BERRY', 0.57, 0.15]],
      [['POME', 0.29, 0.12], ['GRAN', 0.43, 0.18], ['ATE', 0.63, 0.12]],
      [['ORA', 0.3, 0.26], ['NGE', 0.58, 0.16]],
    ] as [string, number, number][][]
  )[flavour]
  for (const cx of faces(w)) {
    const tw = face * 0.84
    for (const [word, y, rh] of rows) {
      c.fillStyle = shade
      type(c, word, cx - tw / 2 + w * 0.005, (y + 0.011) * h, tw, rh * h)
      c.fillStyle = name
      type(c, word, cx - tw / 2, y * h, tw, rh * h)
    }
    c.fillStyle = INK.plum
    mark(c, cx, h * 0.07, face * 0.42)
  }
  return canvas
}

export const boxTexture = (flavour: number) => texture(boxWrap(flavour, Math.min(2048, Q.label)), true)

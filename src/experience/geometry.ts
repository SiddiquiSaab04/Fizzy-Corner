import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, LatheGeometry,
  Matrix4, Path, PlaneGeometry, Quaternion, Shape, ShapeUtils, SphereGeometry, SplineCurve, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CAP, layoutLine } from '../brand/glyphs'
import { Q } from '../lib/quality'

const TAU = Math.PI * 2
const v2 = (pts: number[][]) => pts.map(([x, y]) => new Vector2(x, y))
const curve = (pts: number[][], n: number) => new SplineCurve(v2(pts)).getPoints(n)

/* ------------------------------------------------------------------ can */

/** Slim can: 58 mm body, 138 mm tall, 52 mm lid. One unit is the body radius. */
export const CAN_H = 4.75
const mid = -CAN_H / 2

export function canBody() {
  const pts = [
    ...curve([[0.8, 0.13], [0.9, 0.24], [0.975, 0.38], [1, 0.54]], 14),
    ...v2([[1, 1.4], [1, 2.4], [1, 3.4]]),
    ...curve([[1, 3.98], [0.995, 4.1], [0.965, 4.24], [0.915, 4.38], [0.885, 4.48], [0.88, 4.54]], 18),
  ]
  const g = new LatheGeometry(pts, Q.seg, -Math.PI, TAU)
  // Re-space V by arc length so artwork is not squashed on the shoulders.
  const acc = [0]
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + pts[i].distanceTo(pts[i - 1]))
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setY(i, acc[i % pts.length] / acc[acc.length - 1])
  return g.translate(0, mid, 0)
}

export function canMetal() {
  const base = new LatheGeometry(
    [...curve([[0.001, 0.36], [0.35, 0.31], [0.6, 0.17], [0.7, 0.03]], 12), ...curve([[0.7, 0.03], [0.735, 0], [0.77, 0.03], [0.8, 0.13]], 8)],
    Q.seg,
  )
  const lid = new LatheGeometry(
    [
      ...curve([[0.88, 4.54], [0.885, 4.57], [0.915, 4.6], [0.925, 4.65], [0.915, 4.71], [0.885, 4.745], [0.85, 4.735], [0.835, 4.7]], 22),
      ...curve([[0.835, 4.7], [0.815, 4.58], [0.79, 4.5], [0.765, 4.475], [0.74, 4.5], [0.725, 4.555], [0.7, 4.57]], 18),
      ...curve([[0.7, 4.57], [0.66, 4.57], [0.645, 4.555], [0.62, 4.555], [0.3, 4.555], [0.001, 4.555]], 14),
    ],
    Q.seg,
  )
  // Score line of the mouth, pressed into the panel just in front of the rivet.
  const score = new TorusGeometry(0.29, 0.013, 8, 48).scale(1, 0.8, 1).rotateX(Math.PI / 2).translate(0, 4.556, -0.36)
  return mergeGeometries([base, lid, score])!.translate(0, mid, 0)
}

/** Stay-on tab, modelled lying flat with the rivet at the origin. */
export function canTab() {
  const s = new Shape()
  s.moveTo(-0.15, -0.24)
  s.bezierCurveTo(-0.27, -0.2, -0.24, 0.1, -0.22, 0.28)
  s.bezierCurveTo(-0.2, 0.5, 0.2, 0.5, 0.22, 0.28)
  s.bezierCurveTo(0.24, 0.1, 0.27, -0.2, 0.15, -0.24)
  s.bezierCurveTo(0.06, -0.28, -0.06, -0.28, -0.15, -0.24)
  const hole = new Path()
  hole.absellipse(0, 0.25, 0.145, 0.13, 0, TAU, false, 0)
  s.holes.push(hole)
  const plate = new ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.016, bevelThickness: 0.014, bevelSegments: 4, curveSegments: 20 })
  plate.rotateX(-Math.PI / 2)
  const rivet = new CylinderGeometry(0.062, 0.075, 0.05, 24).translate(0, 0.035, 0).toNonIndexed()
  return mergeGeometries([plate, rivet])!
}

export function canMouth() {
  const s = new Shape()
  s.absellipse(0, 0, 0.27, 0.21, 0, TAU, false, 0)
  const pts = s.getPoints(40)
  const tris = ShapeUtils.triangulateShape(pts, [])
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pts.flatMap((p) => [p.x, 0, p.y])), 3))
  g.setIndex(tris.flatMap(([a, b, c]) => [a, c, b]))
  g.computeVertexNormals()
  return g
}

/* --------------------------------------------------------------- bottle */

const BOTTLE = [[0.74, 0.02], [0.84, 0.08], [0.87, 0.24], [0.87, 0.6]]
const SHOULDER = [[0.87, 2.7], [0.86, 3.0], [0.76, 3.42], [0.54, 3.86], [0.38, 4.28], [0.325, 4.7], [0.315, 5.05]]
export const BOTTLE_H = 5.5

export function bottleGlass() {
  const pts = [
    ...curve([[0.001, 0.16], [0.4, 0.13], [0.68, 0.02], [0.74, 0.02]], 10),
    ...curve(BOTTLE, 12),
    ...curve(SHOULDER, 30),
    ...curve([[0.315, 5.05], [0.365, 5.09], [0.375, 5.16], [0.345, 5.22], [0.345, 5.36], [0.27, 5.4]], 14),
  ]
  return new LatheGeometry(pts, Q.seg).translate(0, -BOTTLE_H / 2, 0)
}

export function bottleJuice() {
  const inset = (p: number[]) => [Math.max(0.001, p[0] - 0.075), p[1] + 0.06]
  const pts = [
    ...curve([[0.001, 0.26], [0.4, 0.24], [0.66, 0.14]], 8),
    ...curve(BOTTLE.map(inset), 10),
    ...curve(SHOULDER.slice(0, 6).map(inset), 22),
    ...v2([[0.25, 4.78], [0.001, 4.765]]),
  ]
  return new LatheGeometry(pts, 56).translate(0, -BOTTLE_H / 2, 0)
}

export const bottleWrap = () =>
  new CylinderGeometry(0.882, 0.882, 2.02, 72, 1, true, -Math.PI / 2).translate(0, 1.66 - BOTTLE_H / 2, 0)

/** Crown cork: domed top and a skirt pressed into 21 flutes, as on the real thing. */
export function bottleCap() {
  const g = new LatheGeometry(curve([[0.001, 5.56], [0.25, 5.55], [0.36, 5.5], [0.4, 5.4], [0.43, 5.28], [0.465, 5.2]], 18), 126)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i))
    const k = 1 + Math.cos(a * 21) * 0.055 * Math.min(1, Math.max(0, (5.48 - p.getY(i)) / 0.2))
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k)
  }
  g.computeVertexNormals()
  return g.translate(0, -BOTTLE_H / 2, 0)
}

/* ---------------------------------------------------------------- fruit */

function tint(g: BufferGeometry, fn: (p: Vector3, out: Color) => void) {
  const p = g.attributes.position
  const col = new Float32Array(p.count * 3)
  const v = new Vector3()
  const c = new Color()
  for (let i = 0; i < p.count; i++) {
    fn(v.fromBufferAttribute(p, i), c)
    c.toArray(col, i * 3)
  }
  g.setAttribute('color', new BufferAttribute(col, 3))
  return g
}

/** Merges parts, keeping only the attributes every fruit part shares. */
function bundle(parts: BufferGeometry[]) {
  const clean = parts.map((g) => {
    const x = g.index ? g.toNonIndexed() : g
    for (const name of Object.keys(x.attributes)) if (!['position', 'normal', 'color'].includes(name)) x.deleteAttribute(name)
    return x
  })
  return mergeVertices(mergeGeometries(clean)!, 1e-4)
}

const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return s - Math.floor(s)
}
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z)
  const f = (t: number) => t * t * (3 - 2 * t)
  const u = f(x - xi), v = f(y - yi), w = f(z - zi)
  const l = (a: number, b: number, t: number) => a + (b - a) * t
  const n = (a: number, b: number, c: number) => hash(xi + a, yi + b, zi + c)
  return l(
    l(l(n(0, 0, 0), n(1, 0, 0), u), l(n(0, 1, 0), n(1, 1, 0), u), v),
    l(l(n(0, 0, 1), n(1, 0, 1), u), l(n(0, 1, 1), n(1, 1, 1), u), v),
    w,
  )
}

const UP = new Vector3(0, 1, 0)
const FRONT = new Vector3(0, 0, 1)

export function strawberryGeo() {
  // y runs from -1 at the tip to 1 at the shoulder.
  const profile = (y: number) => {
    const t = Math.min(1, Math.max(0, (y + 1) / 2))
    return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.62) * 0.94 + 0.06)), 0.72) * (0.42 + 0.56 * t)
  }
  const place = (dir: Vector3) => {
    const flat = Math.hypot(dir.x, dir.z) || 1e-6
    const r = profile(dir.y) * 0.94 * (1 + 0.05 * Math.sin(Math.atan2(dir.z, dir.x) * 3 + 1))
    return new Vector3((dir.x / flat) * r, dir.y * 1.12, (dir.z / flat) * r)
  }
  const N = 130
  const spots = Array.from({ length: N }, (_, i) => place(new Vector3(Math.cos(i * 2.39996), 0.86 - (i / N) * 1.72, Math.sin(i * 2.39996))))
  const body = new SphereGeometry(1, 72, 54)
  const p = body.attributes.position
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const q = Math.abs(v.y) > 0.9999 ? new Vector3(0, v.y * 1.12, 0) : place(v)
    let near = 1
    for (const s of spots) near = Math.min(near, q.distanceTo(s))
    const dent = Math.max(0, 1 - near / 0.1)
    q.multiplyScalar(1 - dent * dent * 0.055)
    p.setXYZ(i, q.x, q.y, q.z)
  }
  body.computeVertexNormals()
  const pale = new Color('#FF5A6E')
  const parts: BufferGeometry[] = [tint(body, (q, c) => c.set('#FF1430').lerp(pale, Math.min(1, Math.max(0, (q.y - 0.55) / 0.7)) * 0.8))]
  const m = new Matrix4()
  const quat = new Quaternion()
  for (const s of spots) {
    quat.setFromUnitVectors(FRONT, new Vector3(s.x, s.y * 0.35, s.z).normalize())
    m.compose(s.clone().multiplyScalar(0.965), quat, new Vector3(0.026, 0.044, 0.02))
    parts.push(tint(new SphereGeometry(1, 6, 5).applyMatrix4(m), (_, c) => c.set('#FFE23D')))
  }
  const tipGreen = new Color('#9BF01F')
  for (let i = 0; i < 9; i++) {
    const leaf = new PlaneGeometry(0.4, 1, 6, 10)
    const lp = leaf.attributes.position
    const len = 0.72 + (i % 3) * 0.08
    for (let j = 0; j < lp.count; j++) {
      const t = lp.getY(j) + 0.5
      const x = lp.getX(j) * Math.pow(Math.max(0, Math.sin(Math.PI * (t * 0.85 + 0.15))), 0.8)
      // Runs outward along +Z, arcs up, then droops over the shoulder.
      lp.setXYZ(j, x, 0.5 * t - 0.95 * t * t + Math.abs(x) * 0.4 + (i % 2) * 0.12 * t, t * len)
    }
    leaf.rotateY((i / 9) * TAU + (i % 3) * 0.12).translate(0, 1.04, 0)
    leaf.computeVertexNormals()
    parts.push(tint(leaf, (q, c) => c.set('#2FB81E').lerp(tipGreen, Math.min(1, Math.hypot(q.x, q.z)))))
  }
  parts.push(tint(new CylinderGeometry(0.045, 0.06, 0.4, 8).translate(0, 1.22, 0).rotateZ(0.12), (_, c) => c.set('#7BD61C')))
  return bundle(parts)
}

export function arilGeo() {
  const g = mergeVertices(new IcosahedronGeometry(1, 2).deleteAttribute('uv').deleteAttribute('normal'))
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const facet = 1 + 0.09 * Math.cos(Math.atan2(z, x) * 5)
    const r = (0.5 + 0.5 * Math.sqrt(Math.max(0, (y + 1) / 2))) * facet * 0.78
    p.setXYZ(i, x * r, y * 1.08, z * r)
  }
  g.computeVertexNormals()
  return g
}

const rindLight = new Color('#FF3F5E')
const rindColor = (q: Vector3, c: Color) => {
  const n = noise3(q.x * 3, q.y * 3, q.z * 3) * 0.7 + noise3(q.x * 9, q.y * 9, q.z * 9) * 0.3
  c.set('#B8003E').lerp(rindLight, n)
}

function pomCrown() {
  const parts: BufferGeometry[] = [tint(new CylinderGeometry(0.2, 0.26, 0.2, 24, 1, true).translate(0, 1.0, 0), (_, c) => c.set('#C9163F'))]
  const tip = new Color('#FF9A5C')
  for (let i = 0; i < 6; i++) {
    const g = new PlaneGeometry(0.24, 0.34, 4, 6).translate(0, 0.17, 0)
    const p = g.attributes.position
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) / 0.34
      p.setXYZ(j, p.getX(j) * (1 - t * 0.85), p.getY(j), 0.2 + t * t * 0.2 - p.getX(j) ** 2)
    }
    g.rotateY((i / 6) * TAU).translate(0, 1.08, 0)
    g.computeVertexNormals()
    parts.push(tint(g, (q, c) => c.set('#D11C42').lerp(tip, Math.min(1, Math.max(0, (q.y - 1.08) * 3)))))
  }
  return parts
}

export function pomegranateGeo() {
  const g = new SphereGeometry(1, 56, 40)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const k = 1 + 0.035 * Math.cos(Math.atan2(z, x) * 6) * (1 - y * y) + (noise3(x * 2.4, y * 2.4, z * 2.4) - 0.5) * 0.07
    p.setXYZ(i, x * k, y * 0.94 * k, z * k)
  }
  g.computeVertexNormals()
  return bundle([tint(g, rindColor), ...pomCrown()])
}

/** Half a pomegranate, cut face toward +Z, chambers packed with arils. */
export function pomHalfGeo() {
  const shell = new SphereGeometry(1, 48, 32, Math.PI, Math.PI).scale(1, 0.95, 1)
  const parts: BufferGeometry[] = [tint(shell, rindColor), ...pomCrown()]
  const face = new CylinderGeometry(0.99, 0.99, 0.05, 64, 6).rotateX(Math.PI / 2).scale(1, 0.95, 1).translate(0, 0, -0.02)
  parts.push(tint(face, (_, c) => c.set('#FFE9C4')))
  const aril = arilGeo()
  const m = new Matrix4()
  const quat = new Quaternion()
  const dir = new Vector3()
  const light = new Color('#FF4C7A')
  for (let s = 0; s < 6; s++)
    for (let ring = 0; ring < 5; ring++) {
      const r = 0.24 + ring * 0.14
      const count = Math.max(1, Math.round((r * 0.82) / 0.135))
      for (let j = 0; j < count; j++) {
        const a = (s / 6) * TAU + (count === 1 ? 0 : (j / (count - 1) - 0.5) * (TAU / 6) * 0.8) + hash(s, ring, j) * 0.04
        dir.set(Math.cos(a), Math.sin(a), 0.75 + hash(j, s, ring) * 0.5).normalize()
        quat.setFromUnitVectors(UP, dir)
        const size = 0.088 + hash(ring, j, s) * 0.018
        m.compose(new Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.95, 0.03), quat, new Vector3(size, size, size))
        const shade = hash(s * 3, j, ring * 5)
        parts.push(tint(aril.clone().applyMatrix4(m), (_, c) => c.set('#E0003F').lerp(light, shade)))
      }
    }
  return bundle(parts)
}

export function orangeGeo() {
  const g = new SphereGeometry(1, 64, 48)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const k = 1 - Math.exp(-((1 - Math.abs(y)) * 22)) * 0.07 - noise3(x * 16, y * 16, z * 16) * 0.018
    p.setXYZ(i, x * k, y * 0.96 * k, z * k)
  }
  g.computeVertexNormals()
  const light = new Color('#FFA51F')
  tint(g, (q, c) => c.set('#FF7300').lerp(light, noise3(q.x * 2, q.y * 2, q.z * 2)))
  const nub = new SphereGeometry(0.07, 10, 8).scale(1, 0.5, 1).translate(0, 0.9, 0)
  return bundle([g, tint(nub, (_, c) => c.set('#8FD11F'))])
}

/** Slice: material group 0 is rind, group 1 the two cut faces. The face looks down +Z. */
export function sliceGeo() {
  const SEG = 72
  const rim = new LatheGeometry(curve([[0.965, -0.075], [0.995, -0.05], [1.003, 0], [0.995, 0.05], [0.965, 0.075]], 10), SEG)
  const disc = (y: number, up: boolean) => {
    const n = up ? 1 : -1
    const pos = [0, y, 0], nor = [0, n, 0], uv = [0.5, 0.5], idx: number[] = []
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * TAU
      pos.push(Math.cos(a) * 0.97, y, Math.sin(a) * 0.97)
      nor.push(0, n, 0)
      uv.push(0.5 + Math.cos(a) * 0.485, 0.5 + Math.sin(a) * 0.485)
      if (i) idx.push(0, ...(up ? [i + 1, i] : [i, i + 1]))
    }
    const out = new BufferGeometry()
    out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    out.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
    out.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    out.setIndex(idx)
    return out
  }
  const cut = mergeGeometries([disc(0.074, true), disc(-0.074, false)])!
  return mergeGeometries([rim, cut], true)!.rotateX(Math.PI / 2)
}

/** A long curl of peel: a band wound on a helix, orange outside, pith inside. */
export function peelGeo() {
  const build = (inner: boolean) => {
    const g = new PlaneGeometry(1, 1, 120, 8)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5
      const v = p.getY(i)
      const a = u * TAU * 2.1
      const w = 0.42 * Math.pow(Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, u))), 0.5)
      const r = 0.5 + 0.22 * Math.sin(u * 3.1) + 0.03 - v * v * 0.12 - (inner ? 0.045 : 0)
      p.setXYZ(i, Math.cos(a) * r, (u - 0.5) * 1.9 + v * w, Math.sin(a) * r)
    }
    g.computeVertexNormals()
    return tint(g, (_, c) => c.set(inner ? '#FFF0C4' : '#FF7A0A'))
  }
  return bundle([build(false), build(true)])
}

/* ----------------------------------------------------------------- type */

/**
 * A headline as one mesh. Every vertex knows where it sits when the letters are squeezed
 * (`position`) and when they have popped (`aWide`); the shader moves between the two.
 * Each line is scaled so its popped width is exactly 1.
 */
export function headlineGeo(lines: readonly string[], depth = 0.045) {
  const pos: number[] = [], wide: number[] = [], info: number[] = [], index: number[] = []
  const laid = lines.map((text) => {
    const l = layoutLine(text)
    return { ...l, k: 1 / l.wide, h: CAP / l.wide }
  })
  const gap = 0.022
  const height = laid.reduce((a, l) => a + l.h, 0) + gap * (lines.length - 1)
  const letters = laid.reduce((a, l) => a + l.placed.length, 0)
  let top = height / 2
  let letter = 0

  for (const line of laid) {
    const base = top - line.h
    const offN = (line.wide - line.narrow) / 2
    for (const { glyph, xn, xw } of line.placed) {
      const id = letter++ / Math.max(1, letters - 1)
      const toPts = (flat: number[]) => {
        const out: Vector2[] = []
        for (let i = 0; i < flat.length; i += 2) out.push(new Vector2(flat[i], flat[i + 1]))
        return out
      }
      const contours = glyph.x.map((c, i) => ({ w: toPts(c), n: toPts(glyph.n[i]) }))
      // Drop closing duplicates so triangulation gets clean rings.
      for (const c of contours)
        if (c.w[0].distanceTo(c.w[c.w.length - 1]) < 1e-5) {
          c.w.pop()
          c.n.pop()
        }
      const area = (c: { w: Vector2[] }) => ShapeUtils.area(c.w)
      const biggest = contours.reduce((a, b) => (Math.abs(area(a)) > Math.abs(area(b)) ? a : b))
      const solid = Math.sign(area(biggest))
      const outers = contours.filter((c) => Math.sign(area(c)) === solid)
      const holes = contours.filter((c) => Math.sign(area(c)) !== solid)

      const push = (n: Vector2, w: Vector2, z: number, side: number) => {
        pos.push((xn + n.x + offN) * line.k - 0.5, base + n.y * line.k, z)
        wide.push((xw + w.x) * line.k - 0.5, base + w.y * line.k, z)
        info.push(id, base, line.h, side)
        return pos.length / 3 - 1
      }
      for (const outer of outers) {
        const rings = outer === biggest ? [outer, ...holes] : [outer]
        const tris = ShapeUtils.triangulateShape(outer.w.slice(), rings.slice(1).map((r) => r.w.slice()))
        const start = pos.length / 3
        for (const r of rings) r.w.forEach((w, i) => push(r.n[i], w, 0, 0))
        for (const [a, b, c] of tris) index.push(start + a, start + b, start + c)
        for (const r of rings)
          for (let i = 0; i < r.w.length; i++) {
            const j = (i + 1) % r.w.length
            const a = push(r.n[i], r.w[i], 0, 1), b = push(r.n[j], r.w[j], 0, 1)
            const c = push(r.n[j], r.w[j], -depth, 1), d = push(r.n[i], r.w[i], -depth, 1)
            index.push(a, b, c, a, c, d)
          }
      }
    }
    top = base - gap
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geometry.setAttribute('aWide', new BufferAttribute(new Float32Array(wide), 3))
  geometry.setAttribute('aInfo', new BufferAttribute(new Float32Array(info), 4))
  geometry.setIndex(index)
  return { geometry, height }
}

/* ------------------------------------------------------------- juice box */

/** Half extents of the box, and how far around the wrap each face starts. */
const BOX = { w: 0.8, d: 0.54, h: 2.6, r: 0.07 }
export const BOX_WRAP = 4 * (BOX.w + BOX.d)

/** Printed sleeve: a rounded rectangle swept upward with softened edges. U runs once around, front face centred at 0.5. */
export function boxSleeve() {
  const { w, d, h, r } = BOX
  const ring: { x: number; z: number; u: number }[] = []
  const corner = (cx: number, cz: number, from: number) => {
    for (let i = 0; i <= 5; i++) {
      const a = from + (i / 5) * (Math.PI / 2)
      ring.push({ x: cx + Math.sin(a) * r, z: cz + Math.cos(a) * r, u: 0 })
    }
  }
  // Starts at the middle of the back and walks around so that U increases to the viewer's right.
  ring.push({ x: 0, z: -d, u: 0 })
  corner(-w + r, -d + r, Math.PI)
  corner(-w + r, d - r, Math.PI * 1.5)
  corner(w - r, d - r, 0)
  corner(w - r, -d + r, Math.PI / 2)
  ring.push({ x: 0, z: -d, u: 0 })
  let len = 0
  ring.forEach((p, i) => {
    if (i) len += Math.hypot(p.x - ring[i - 1].x, p.z - ring[i - 1].z)
    p.u = len
  })
  const rows = [[0, 0.06], [0.015, 0.02], [0.05, 0], [h - 0.05, 0], [h - 0.015, 0.02], [h, 0.06]]
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  rows.forEach(([y, inset], j) =>
    ring.forEach((p, i) => {
      pos.push(p.x * (1 - inset / w), y - h / 2, p.z * (1 - inset / d))
      uv.push(p.u / len, y / h)
      if (i && j) {
        const a = j * ring.length + i, b = a - 1, c = a - ring.length, e = c - 1
        idx.push(e, c, a, e, a, b)
      }
    }),
  )
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Folded ends: caps, the crimped seam on top and its two tucked ears. */
export function boxEnds() {
  const { w, d, h } = BOX
  const slab = (x: number, y: number, z: number) => new BoxGeometry(x, y, z).toNonIndexed()
  const ear = (side: number) => {
    const s = new Shape()
    s.moveTo(-d + 0.06, 0)
    s.lineTo(d - 0.06, 0)
    s.lineTo(0, -d * 0.95)
    s.closePath()
    return new ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }).rotateY((side * Math.PI) / 2).translate(side * (w + 0.004), h / 2 - 0.03, 0)
  }
  return mergeGeometries([
    slab(w * 2 - 0.12, 0.012, d * 2 - 0.12).translate(0, h / 2, 0),
    slab(w * 2 - 0.12, 0.012, d * 2 - 0.12).translate(0, -h / 2, 0),
    slab(w * 2 - 0.08, 0.15, 0.03).rotateX(1.1).translate(0, h / 2 + 0.045, 0.02),
    ear(1), ear(-1),
  ])!
}

/** Bendy straw with a candy stripe baked into vertex colours. */
export function boxStraw(stripe: string) {
  const top = BOX.h / 2
  const path = new CatmullRomCurve3(
    [[0.42, -0.2, 0.22], [0.42, 0.3, 0.22], [0.42, 0.82, 0.22], [0.46, 1.0, 0.22], [0.62, 1.12, 0.22], [0.98, 1.28, 0.22]].map(([x, y, z]) => new Vector3(x, top + y, z)),
  )
  const SEG = 110
  const g = new TubeGeometry(path, SEG, 0.062, 12)
  const col = new Float32Array(g.attributes.position.count * 3)
  const a = new Color(stripe), b = new Color('#ffffff')
  for (let i = 0; i < g.attributes.position.count; i++) {
    const along = Math.floor(i / 13) / SEG, around = (i % 13) / 12
    const on = ((along * 15 + around) % 1 + 1) % 1 < 0.5
    ;(on ? a : b).toArray(col, i * 3)
  }
  g.setAttribute('color', new BufferAttribute(col, 3))
  return g
}

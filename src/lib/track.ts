/**
 * Keyframe track with monotone cubic interpolation: passes through every key with
 * continuous velocity and never overshoots, so chained camera moves read as one take.
 */
export function track(keys: [number, number][]) {
  const n = keys.length
  const t = keys.map((k) => k[0])
  const v = keys.map((k) => k[1])
  const d = t.slice(1).map((x, i) => (v[i + 1] - v[i]) / (x - t[i]))
  const m = v.map((_, i) => {
    if (i === 0 || i === n - 1) return 0
    if (d[i - 1] * d[i] <= 0) return 0
    const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i]
    const a = 2 * h1 + h0, b = h1 + 2 * h0
    return (a + b) / (a / d[i - 1] + b / d[i])
  })
  return (x: number) => {
    if (x <= t[0]) return v[0]
    if (x >= t[n - 1]) return v[n - 1]
    let i = 0
    while (x > t[i + 1]) i++
    const h = t[i + 1] - t[i]
    const s = (x - t[i]) / h
    const s2 = s * s, s3 = s2 * s
    return (2 * s3 - 3 * s2 + 1) * v[i] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * v[i + 1] + (s3 - s2) * h * m[i + 1]
  }
}

export type Track = ReturnType<typeof track>

/** Rows of [time, ...channels] into one function writing all channels. */
export function tracks<K extends string>(names: readonly K[], rows: number[][]) {
  const fns = names.map((_, c) => track(rows.map((r) => [r[0], r[c + 1]])))
  return (x: number, out: Record<K, number>) => {
    for (let i = 0; i < names.length; i++) out[names[i]] = fns[i](x)
  }
}

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t) }
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const damp = (a: number, b: number, k: number, dt: number) => mix(a, b, 1 - Math.exp(-k * dt))

export type Tier = 'high' | 'mid' | 'low'

/** Reads the GPU name once, then hands the context straight back. Null means no WebGL2. */
function probe(): string | null {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return null
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return name
  } catch {
    return null
  }
}

const gpu = probe()
export const hasWebGL = gpu !== null
const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600
// Integrated Intel graphics and software renderers get the same film with cheaper materials.
const modest = /Intel.*(HD|UHD|Iris)|SwiftShader|Basic Render|llvmpipe|Mali-[GT][0-7]/i.test(gpu ?? '') || (navigator.hardwareConcurrency ?? 8) <= 4

export const tier: Tier = phone ? 'low' : modest ? 'mid' : 'high'
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

type Quality = {
  /** Upper bound on device pixel ratio, and the floor adaptive scaling may drop to. */
  dpr: [number, number]
  label: number
  drops: number
  bubbles: number
  /** Multiplier on fruit counts. */
  fruit: number
  shadows: boolean
  /** Real refraction in the bottles, plus dense liquid meshes. */
  glass: boolean
  /** Second specular layer on fruit and liquid. */
  coat: boolean
  seg: number
}

export const Q: Quality = {
  high: { dpr: [1, 1.75], label: 3072, drops: 2048, bubbles: 420, fruit: 1, shadows: true, glass: true, coat: true, seg: 96 },
  mid: { dpr: [0.75, 1], label: 2048, drops: 2048, bubbles: 220, fruit: 0.8, shadows: false, glass: false, coat: false, seg: 72 },
  low: { dpr: [0.9, 1.5], label: 1536, drops: 1024, bubbles: 130, fruit: 0.6, shadows: false, glass: false, coat: false, seg: 56 },
}[tier] as Quality

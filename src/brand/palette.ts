import { Color } from 'three'

export const INK = {
  acid: '#F5FF3D',
  shock: '#FF2994',
  pink: '#FF4CB8',
  orange: '#FF851B',
  lime: '#B9FF28',
  royal: '#244BFF',
  purple: '#933CFF',
  red: '#FF354D',
  tangerine: '#FFA51F',
  plum: '#2B0036',
  night: '#1B0230',
  baby: '#FFC4E1',
  lavender: '#C8A8FF',
  magenta: '#C4007A',
  cyan: '#2FE6FF',
  coral: '#FF6F61',
  white: '#FFFFFF',
} as const

export type FlavourId = 0 | 1 | 2

export const FLAVOURS = [
  { name: 'Strawberry', juice: '#FF1F5A', tab: INK.acid, glass: '#ff9cc4' },
  { name: 'Pomegranate', juice: '#D6005F', tab: '#FF6F61', glass: '#c9a2ff' },
  { name: 'Orange', juice: '#FF7A00', tab: INK.lime, glass: '#ffd08a' },
] as const

/** One world of colour. `field` = base, form, accent, glow. */
export type World = {
  field: [string, string, string, string]
  type: string
  typeSide: string
  juice: string
  ink: string
}

const w = (field: World['field'], type: string, typeSide: string, juice: string, ink: string): World => ({
  field, type, typeSide, juice, ink,
})

/**
 * The colour journey. Scroll moves a single float through this list, and the
 * fraction between two entries is how far the next world has burst through.
 * An entry with three variants follows whichever flavour the visitor has picked.
 */
export const WORLDS: (World | [World, World, World])[] = [
  w([INK.shock, INK.pink, INK.red, '#FF8FD0'], INK.acid, '#D4004F', FLAVOURS[0].juice, INK.plum),
  w([INK.purple, '#5A2BFF', INK.royal, '#D05CFF'], INK.lime, '#3A0A9E', FLAVOURS[1].juice, INK.white),
  w([INK.orange, INK.tangerine, '#FFD21F', '#FFE45C'], '#7A1FFF', '#3D0099', FLAVOURS[2].juice, INK.plum),
  w([INK.lime, '#D6FF3D', '#7BEB1E', INK.acid], INK.purple, '#4B00B5', INK.shock, INK.plum),
  // Night: the one dark room in the house, so the theory gets everyone's attention.
  w([INK.night, '#35095C', '#4F14A0', '#7A32E0'], INK.baby, '#B01478', INK.shock, INK.baby),
  [
    w([INK.lavender, '#DCC8FF', '#B48AFF', '#E2D2FF'], INK.shock, '#8E0F6B', FLAVOURS[0].juice, INK.plum),
    w([INK.baby, '#FFDDEE', '#FF9FD0', '#FFF0F8'], INK.purple, '#4A0BA8', FLAVOURS[1].juice, INK.plum),
    w([INK.purple, '#A95CFF', '#6E1FE6', '#D9B8FF'], INK.acid, '#5A1200', FLAVOURS[2].juice, INK.white),
  ],
  [
    w([INK.baby, '#FFDDEE', '#FF9FD0', '#FFF2F9'], INK.purple, '#4A0BA8', FLAVOURS[0].juice, INK.plum),
    w([INK.lavender, '#DCC8FF', '#B48AFF', '#F2E8FF'], INK.shock, '#8E0F6B', FLAVOURS[1].juice, INK.plum),
    w([INK.acid, '#FFF78A', '#E3F500', '#FFFFB8'], INK.red, '#96001F', FLAVOURS[2].juice, INK.plum),
  ],
]

export type WorldColors = { field: [Color, Color, Color, Color]; type: Color; typeSide: Color; juice: Color }

const toColors = (x: World): WorldColors => ({
  field: x.field.map((c) => new Color(c)) as WorldColors['field'],
  type: new Color(x.type),
  typeSide: new Color(x.typeSide),
  juice: new Color(x.juice),
})

const CACHE = WORLDS.map((entry) => (Array.isArray(entry) ? entry.map(toColors) : [toColors(entry)]))
/** Index of the final world. */
export const LAST_WORLD = WORLDS.length - 1
const last = LAST_WORLD

/** Writes world `index` into `out`, blending flavour variants by weight. */
export function readWorld(index: number, weights: readonly number[], out: WorldColors) {
  const variants = CACHE[Math.min(Math.max(index, 0), last)]
  const mixInto = (target: Color, pick: (c: WorldColors) => Color) => {
    if (variants.length === 1) return void target.copy(pick(variants[0]))
    target.setRGB(0, 0, 0)
    variants.forEach((v, i) => {
      const c = pick(v)
      target.r += c.r * weights[i]
      target.g += c.g * weights[i]
      target.b += c.b * weights[i]
    })
  }
  for (let k = 0; k < 4; k++) mixInto(out.field[k], (c) => c.field[k])
  mixInto(out.type, (c) => c.type)
  mixInto(out.typeSide, (c) => c.typeSide)
  mixInto(out.juice, (c) => c.juice)
}

export const blankWorld = (): WorldColors => ({
  field: [new Color(), new Color(), new Color(), new Color()],
  type: new Color(),
  typeSide: new Color(),
  juice: new Color(),
})

export function inkFor(pal: number, flavour: FlavourId) {
  const entry = WORLDS[Math.min(Math.round(pal), last)]
  return (Array.isArray(entry) ? entry[flavour] : entry).ink
}

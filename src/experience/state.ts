import type { FlavourId } from '../brand/palette'

/**
 * Everything the 3D world reads each frame. GSAP writes `S` from scroll, input
 * handlers write `L`. Neither goes through React, so scrolling never re-renders.
 */
export const HEADLINES = {
  hero: { wide: ['MAKE_SOME', 'POP'], tall: ['MAKE', 'SOME', 'POP'] },
  average: { wide: ['NOT_YOUR', 'AVERAGE', 'SODA'], tall: ['NOT', 'YOUR', 'AVERAGE', 'SODA'] },
  unexpected: { wide: ['TASTE_THE', 'UNEXPECTED'], tall: ['TASTE', 'THE', 'UNEXPECTED'] },
  toomuch: { wide: ['TOO_MUCH', 'FLAVOUR?'], tall: ['TOO', 'MUCH', 'FLAVOUR?'] },
  never: { wide: ['NEVER.'], tall: ['NEVER.'] },
  attitude: { wide: ['GOOD TASTE', 'BAD ATTITUDE'], tall: ['GOOD', 'TASTE', 'BAD', 'ATTITUDE'] },
  kinds: { wide: ['ALL KINDS', 'OF JUICE'], tall: ['ALL KINDS', 'OF', 'JUICE'] },
  world: { wide: ['POP_YOUR', 'WORLD'], tall: ['POP', 'YOUR', 'WORLD'] },
} as const

export type HeadlineId = keyof typeof HEADLINES

/** show: 0 below its mask, 1 in place, 2 gone through the top. press: 0 squeezed, 1 popped. */
export type TypeState = { show: number; press: number; x: number; y: number; z: number; w: number; h: number; ry: number; rz: number }

const type = (over: Partial<TypeState> = {}): TypeState => ({
  show: 0, press: 0, x: 0, y: 0, z: 2.6, w: 0.86, h: 0.8, ry: 0, rz: 0, ...over,
})

export const S = {
  /** Master time, 0 to 100. Camera and product splines are evaluated at this value. */
  t: 0,
  pal: 0,
  burstX: 0,
  burstY: 0,
  /** Fruit phase per flavour: 0 waiting below, 1 surrounding the can, 2 risen out of the top. */
  fruit: [0, 0, 0],
  ribbonHead: 0,
  ribbonTail: 0,
  ribbonSpin: 0,
  crown: 0,
  spray: 0,
  slice: 0,
  bottles: 0,
  /** Cans, bottles and boxes circling the theory text. */
  ring: 0,
  range: 0,
  fin: 0,
  light: 1,
  /** How far fruit has cleared out of the way of reading copy, per screen edge. */
  clearL: 0,
  clearR: 0,
  type: {
    hero: type({ show: 1, press: 0 }),
    average: type({ w: 0.8 }),
    unexpected: type(),
    toomuch: type(),
    never: type({ z: -4.3, w: 0.82 }),
    attitude: type({ y: 0.44, h: 0.5 }),
    kinds: type({ y: 0.5, h: 0.44, w: 0.8 }),
    world: type(),
  } as Record<HeadlineId, TypeState>,
}

export const L = {
  px: 0, py: 0,
  /** Smoothed pointer. */
  sx: 0, sy: 0,
  intro: 0,
  flavour: 0 as FlavourId,
  weights: [1, 0, 0],
  /** Carousel angle in flavour steps, unwrapped so it always turns the short way. */
  carousel: 0,
  carouselTarget: 0,
  drag: [0, 0, 0],
  spin: [0, 0, 0],
  dragging: false,
  hover: 0,
  shake: 0,
  holding: false,
  pop: 0,
  opened: 0,
  /** 1 while a headline is in place behind the product. */
  reading: 0,
  portrait: innerWidth / innerHeight < 0.85,
}

export function pickFlavour(next: FlavourId) {
  let step = next - (((L.flavour % 3) + 3) % 3)
  if (step > 1) step -= 3
  if (step < -1) step += 3
  L.carouselTarget += step
  L.flavour = next
}

if (import.meta.env.DEV) Object.assign(window, { __S: S, __L: L })

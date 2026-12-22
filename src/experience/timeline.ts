import gsap from 'gsap'
import { L, S, type HeadlineId } from './state'
import { tracks } from '../lib/track'

/** Length of the film in master time. */
export const END = 118

/** Places you can jump to, in master time. Each one is a composed frame, not a section top. */
export const STOPS = [
  { name: 'Start', t: 0 },
  { name: 'Strawberry', t: 23 },
  { name: 'Pomegranate', t: 46.5 },
  { name: 'Orange', t: 68.5 },
  { name: 'Bottles', t: 77.5 },
  { name: 'Our theory', t: 92.5 },
  { name: 'All the juice', t: 107 },
  { name: 'Pop one', t: END },
] as const

const PI = Math.PI

/* ----------------------------------------------------- camera, one take */

const CAM = ['x', 'y', 'z', 'tx', 'ty', 'tz', 'fov', 'roll'] as const
export type CamPose = Record<(typeof CAM)[number], number>

// Last column marks frames that carry reading copy: portrait screens lift the product there.
const SHOTS = [
  [0, 0, 0.2, 12.6, 0, 0, 0, 32, 0, 0],
  [6, 0.9, -0.5, 11, 0, 0, 0, 32, -0.02, 0],
  [14, -3.6, -3, 9.2, 0, 0.15, 0, 34, 0.07, 0],
  [20, 0.6, 3.9, 6.2, -0.6, 1.0, 0, 32, -0.03, 1],
  [26, 2.1, 4.6, 5.4, -0.55, 0.9, 0, 32, 0.02, 1],
  [33, 0.4, 0.6, 12, 0, 0, 0, 33, 0.05, 0],
  [40, 3.4, 1.4, 10.6, 0, 0, 0, 33, -0.05, 0],
  [46, -1.4, -1.1, 8, 1.7, 0.1, 0, 31, 0.04, 1],
  [53, -0.3, 0.3, 11.2, 0, 0, 0, 33, 0, 0],
  [60, -2.7, 2.1, 10.6, 0, 0, 0, 33, 0.06, 0],
  [64, 0, -1.2, 9.4, 0, 0, 0, 34, -0.03, 0],
  [69, 1.9, 0.9, 7.4, -1.3, 0.2, 0, 31, -0.04, 1],
  [76, -0.6, -0.5, 13.2, -0.95, 0, 0, 32, 0.02, 0],
  [80, 0.6, 0.2, 12.8, -0.85, 0, 0, 32, 0, 0],
  [86, 0.3, 0.5, 12.6, 0, 0, 0, 32, 0.03, 0],
  [92, -0.5, -0.2, 12.2, 0, 0, 0, 32, -0.025, 0],
  [98, 0, 0.7, 12.6, 0, 0, 0, 32, 0, 0],
  [105, 0, 1.3, 12.6, 0, 0, 0, 32, 0, 0],
  [109, 0, 1, 12.3, 0, 0, 0, 32, 0, 0],
  [116, 0, 0.1, 11.8, 0, -0.1, 0, 32, 0, 0],
]

const landscapeCam = tracks(CAM, SHOTS)
/** Portrait: [distance, lift]. The words take the top third, so the camera backs off and looks higher. */
const portraitFrame = (t: number): [number, number] => {
  if (t > 70 && t <= 80) return [1.3, 0.45] // bottles, with copy below
  if (t > 80 && t < 100) return [1.3, 0] // the theory ring is centred
  if (t >= 100 && t < 112) return [1.3, 1.1] // the range
  if (t >= 112) return [1.45, 1.1] // the shake button needs the floor
  return [t === 14 ? 1.75 : t > 34 ? 1.55 : 1.45, 1.42]
}
const portraitCam = tracks(
  CAM,
  SHOTS.map(([t, x, y, z, , ty, tz, fov, roll, copy]) => {
    if (copy) return [t, x * 0.55, y * 0.75 - 1.25, z + 8.2, 0, ty - 1.75, tz, fov + 4, roll]
    const [back, lift] = portraitFrame(t)
    return [t, x * 0.7, y + lift, z * back, 0, ty + lift, tz, fov + 2, roll]
  }),
)
export const readCamera = (t: number, out: CamPose) => (L.portrait ? portraitCam : landscapeCam)(t, out)

/* ------------------------------------------------------------- products */

const PROD = ['x', 'y', 'z', 'rx', 'ry', 'rz', 's'] as const
export type ProductPose = Record<(typeof PROD)[number], number>

// The artwork repeats every half turn, so multiples of PI face front. Each can hands
// the same patch of space to the next: one drifts back out of focus as another arrives.
const CANS = [
  tracks(PROD, [
    [0, 0, 0, 0, 0.14, 0, -0.2, 1.14],
    [8, 0, 0, 0, 0.1, 1.5, -0.14, 1.1],
    [14, 0, 0, 0, -0.06, PI - 0.35, 0.1, 1.08],
    [21, 0, 0, 0, 0, PI + 0.1, -0.05, 1],
    [27, 0, 0, 0, 0, PI + 0.75, -0.1, 1],
    [33, -4.2, 2.2, -6, 0.5, 2.6 * PI, 0.5, 0.95],
    [39, -12, 13, -13, 0.9, 4 * PI, 0.9, 0.9],
  ]),
  tracks(PROD, [
    [26, 6.5, -9, 2, -0.6, -2.4, -0.9, 1],
    [34, 0.2, -0.2, 0, 0.1, -0.3, 0.22, 1.08],
    [40, 0, 0, 0, 0.06, PI + 0.3, 0.12, 1.08],
    [46, 0, 0, 0, -0.04, 2 * PI - 0.3, -0.08, 1],
    [50, 0, 0, 0, 0, 2 * PI + 0.2, -0.04, 1],
    [57, -8, -2.5, -3, 0.3, 3.6 * PI, 0.8, 0.95],
    [62, -15, -5, -8, 0.4, 4.4 * PI, 1.1, 0.9],
  ]),
  tracks(PROD, [
    [48, 14, 10, -9, 0.8, -3 * PI, 0.9, 0.9],
    [57, 0.1, 0.1, 0, 0.12, -0.4, -0.2, 1.08],
    [60, 0, 0, 0, 0.1, 0, -0.17, 1.08],
    [64, 0, 0, 0, -0.04, PI, 0.1, 1.1],
    [69, 0, 0, 0, 0.03, 2 * PI + 0.08, 0.07, 1],
    [72, 0, 0.8, 0, 0.03, 2 * PI + 0.7, 0.05, 1],
    [78, 2, 11, -5, 0.3, 4 * PI, 0.4, 0.9],
  ]),
]
/** Master-time window in which each can is part of the story, before the range brings them all back. */
export const CAN_WINDOW = [[-1, 38.5], [26.5, 61], [49, 77.5]] as const
export const readCan = (i: number, t: number, out: ProductPose) => CANS[i](t, out)

/** Which can responds to dragging at this moment in the story. */
export const activeCan = (t: number) => (t < 31 ? 0 : t < 54 ? 1 : t < 74 ? 2 : t > 102 ? L.flavour : -1)

/* ------------------------------------------------------- master timeline */

function headline(tl: gsap.core.Timeline, id: HeadlineId, at: number, pop: number, leave?: number, gone = 0) {
  const s = S.type[id]
  tl.to(s, { show: 1, duration: (pop - at) * 0.9, ease: 'none' }, at)
    // Squeezed on arrival, then the pressure goes.
    .to(s, { press: 1, duration: (pop - at) * 1.15, ease: 'back.out(1.5)' }, at + (pop - at) * 0.35)
  // A slow pan across the product, so no letter stays hidden behind it.
  tl.fromTo(s, { x: 0.06 }, { x: leave === undefined ? 0 : -0.06, duration: (leave === undefined ? pop : gone) - at, ease: 'sine.inOut' }, at)
  if (leave === undefined) return
  tl.to(s, { press: 0, duration: gone - leave, ease: 'power2.in' }, leave)
    .to(s, { show: 2, duration: (gone - leave) * 0.9, ease: 'none' }, leave + (gone - leave) * 0.2)
}

/** HTML copy moves with the scroll the whole time it is on screen; lines rise through masks. */
function copy(tl: gsap.core.Timeline, root: HTMLElement, id: string, from: number, to: number, stay = false) {
  const el = root.querySelector<HTMLElement>(`[data-copy="${id}"]`)
  if (!el) return
  const lines = el.querySelectorAll('[data-line]')
  const inDur = 1.6
  tl.set(el, { autoAlpha: from === 0 ? 1 : 0 }, 0)
  if (from > 0) {
    tl.to(el, { autoAlpha: 1, duration: 0.5 }, from)
    if (lines.length) tl.fromTo(lines, { yPercent: 115 }, { yPercent: 0, duration: inDur, stagger: 0.28, ease: 'power3.out' }, from)
  }
  if (!stay) {
    tl.fromTo(el, { y: from === 0 ? 0 : 34 }, { y: -34, duration: to - from }, from)
    tl.to(lines, { yPercent: -115, duration: inDur * 0.8, stagger: 0.16, ease: 'power2.in' }, to - inDur)
    tl.to(el, { autoAlpha: 0, duration: 0.3 }, to + 0.35)
  }
}

/** The theory: each word lifts into place and lights up as you scroll, then the whole thought rises away. */
function theory(tl: gsap.core.Timeline, root: HTMLElement, from: number, to: number) {
  const el = root.querySelector<HTMLElement>('[data-theory]')
  if (!el) return
  const words = el.querySelectorAll('[data-word]')
  tl.set(el, { autoAlpha: 0 }, 0)
  tl.to(el, { autoAlpha: 1, duration: 0.4 }, from)
  tl.fromTo(words, { yPercent: 118, rotate: 7 }, { yPercent: 0, rotate: 0, duration: 1.1, stagger: { amount: 6.2 }, ease: 'back.out(1.6)' }, from)
  tl.to(words, { yPercent: -118, duration: 0.8, stagger: { amount: 1.3 }, ease: 'power2.in' }, to - 2.1)
  tl.set(el, { autoAlpha: 0 }, to + 0.2)
}

export function buildTimeline(root: HTMLElement) {
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } })
  tl.fromTo(S, { t: 0 }, { t: END, duration: END }, 0)

  // Colour. Each burst starts where the incoming product is.
  const burst = (from: number, at: number, dur: number, x: number, y: number) => {
    tl.set(S, { burstX: x, burstY: y }, at - 0.01)
    tl.fromTo(S, { pal: from }, { pal: from + 1, duration: dur, ease: 'sine.inOut', immediateRender: false }, at)
  }
  burst(0, 28, 7.5, 0.35, -0.3)
  burst(1, 50.5, 7, 0.2, 0.25)
  burst(2, 70, 6.5, 0, -0.9)
  burst(3, 80, 7, 0, 0.1)
  burst(4, 97, 7, 0, 0.1)
  burst(5, 109.5, 6, 0, 0)

  headline(tl, 'average', 9, 13, 16, 19)
  headline(tl, 'unexpected', 33.5, 38, 41, 44)
  headline(tl, 'toomuch', 56, 59.5, 61, 63)
  headline(tl, 'never', 61.8, 64, 65, 66.8)
  headline(tl, 'attitude', 72, 76, 79, 82)
  headline(tl, 'kinds', 100, 104, 109, 111.5)
  headline(tl, 'world', 110.5, 114.5)
  // The hero arrives popped (the intro does that) and is squeezed away by the first scroll.
  tl.fromTo(S.type.hero, { press: 1 }, { press: 0, duration: 6.5, ease: 'power1.inOut' }, 1.5)
    .fromTo(S.type.hero, { show: 1 }, { show: 2, duration: 5.5 }, 4)

  // Fruit rises through the frame like bubbles do: in from below, out through the top.
  const fruit = (i: number, from: number, inAt: number, inDur: number, outAt: number, outDur: number) => {
    tl.fromTo(S.fruit, { [i]: from }, { [i]: 1, duration: inDur, ease: 'sine.out' }, inAt)
    tl.to(S.fruit, { [i]: 2, duration: outDur, ease: 'sine.in' }, outAt)
  }
  fruit(0, 0.72, 0, 9, 26, 10)
  fruit(1, 0, 28.5, 10, 49, 9)
  fruit(2, 0, 50.5, 9, 69, 8)

  // The pour: drains upward before each macro shot, returns with the next flavour.
  const pour = (headAt: number, headDur: number, tailAt: number, tailDur: number) => {
    tl.set(S, { ribbonHead: 0, ribbonTail: 0 }, headAt - 0.01)
    tl.to(S, { ribbonHead: 1.15, duration: headDur, ease: 'sine.out' }, headAt)
    tl.to(S, { ribbonTail: 1.15, duration: tailDur, ease: 'sine.in' }, tailAt)
  }
  tl.set(S, { ribbonHead: 1.15, ribbonTail: 0 }, 0)
  tl.to(S, { ribbonTail: 1.15, duration: 6, ease: 'sine.in' }, 13)
  pour(31, 7, 40, 5)
  pour(54, 7, 62, 5)
  pour(72, 6, 79, 5)
  tl.fromTo(S, { ribbonSpin: 0 }, { ribbonSpin: 14, duration: 100 }, 0)

  // Splashes ride the same moments as the colour bursts.
  for (const [at, dur] of [[29, 8], [52, 8], [71, 7]]) {
    tl.fromTo(S, { crown: 0 }, { crown: 1, duration: dur, ease: 'sine.out', immediateRender: false }, at)
    tl.fromTo(S, { spray: 0 }, { spray: 1, duration: dur + 1, ease: 'none', immediateRender: false }, at)
  }
  tl.fromTo(S, { slice: 0 }, { slice: 1, duration: 8.5, ease: 'sine.inOut' }, 49)

  tl.to(S, { bottles: 1, duration: 6, ease: 'power2.out' }, 71.5)
  tl.to(S, { ring: 1, duration: 7, ease: 'sine.inOut' }, 80)
  tl.to(S, { range: 1, duration: 6.5, ease: 'sine.inOut' }, 97.5)
  tl.to(S, { fin: 1, duration: 6.5, ease: 'sine.inOut' }, 109)
  tl.to(S, { light: 0.55, duration: 5 }, 17).to(S, { light: 1, duration: 5 }, 29)

  const clear = (side: 'clearL' | 'clearR', from: number, to: number) =>
    tl.to(S, { [side]: 1, duration: 2 }, from - 2).to(S, { [side]: 0, duration: 2 }, to)
  clear('clearL', 19, 27.5)
  clear('clearR', 19, 27)
  clear('clearR', 43, 49.5)
  clear('clearL', 66, 71)

  copy(tl, root, 'hero', 0, 5.5)
  copy(tl, root, 'strawberry', 19, 28)
  copy(tl, root, 'notes', 19.5, 27.2)
  copy(tl, root, 'pomegranate', 43, 50)
  copy(tl, root, 'orange', 66, 71.5)
  copy(tl, root, 'bottles', 75, 80.5)
  theory(tl, root, 84.5, 97)
  copy(tl, root, 'range', 102.5, 109.5)
  copy(tl, root, 'finale', 113.5, END, true)
  tl.set({}, {}, END)
  return tl
}

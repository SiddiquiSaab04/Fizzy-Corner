import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { INK, inkFor } from '../brand/palette'
import { END, STOPS, buildTimeline } from '../experience/timeline'
import { L, S } from '../experience/state'
import { reducedMotion, tier } from './quality'

gsap.registerPlugin(ScrollTrigger)

let lenis: Lenis | null = null
let trigger: ScrollTrigger | null = null
let covered = false
const coverListeners = new Set<(covered: boolean) => void>()
/** Tells the stage when the footer has completely covered it. */
export const onCovered = (fn: (covered: boolean) => void) => {
  coverListeners.add(fn)
  return () => void coverListeners.delete(fn)
}
const listeners = new Set<(t: number, stop: number) => void>()

export const onStory = (fn: (t: number, stop: number) => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export function goTo(t: number) {
  const y = (t / END) * (trigger?.end ?? 0)
  if (lenis) lenis.scrollTo(y, { duration: 2.4, easing: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2) })
  else window.scrollTo({ top: y })
}

const nearestStop = (t: number) => {
  let best = 0
  STOPS.forEach((s, i) => { if (Math.abs(s.t - t) < Math.abs(STOPS[best].t - t)) best = i })
  return best
}

/** Wires scroll to the master timeline. Returns a cleanup function. */
export function startStory(overlay: HTMLElement, stage: HTMLElement, runway: HTMLElement, footer: HTMLElement) {
  const tl = buildTimeline(overlay)
  let ink = ''
  const shout = footer.querySelector('[data-shout]')
  let shouting = false
  const report = () => {
    // Once the footer has risen under the header, the header takes the footer's ink.
    const next = trigger && scrollY > trigger.end + 40 && footer.getBoundingClientRect().top < 60 ? INK.baby : inkFor(S.pal, L.flavour)
    if (next !== ink) {
      ink = next
      const root = document.documentElement.style
      root.setProperty('--ink', ink)
      root.setProperty('--ink-flip', ink === INK.plum ? INK.baby : INK.night)
    }
    // The capitals run the full width, so the header steps aside while they pass under it.
    const past = !!trigger && scrollY > trigger.end
    const rise = past ? footer.getBoundingClientRect().top : innerHeight
    const under = !!shout && rise < 110 && shout.getBoundingClientRect().bottom > 10
    if (under !== shouting) document.documentElement.classList.toggle('is-shouting', (shouting = under))
    // Nothing of the scene is left to see well before this point, so it can stop drawing.
    const now = rise < innerHeight * -0.2
    if (now !== covered) coverListeners.forEach((fn) => fn((covered = now)))
    const stop = nearestStop(S.t)
    listeners.forEach((fn) => fn(S.t, stop))
  }
  gsap.ticker.add(report)

  // The film ends where the runway does; the footer then scrolls up over the last frame.
  const span = { trigger: runway, start: 'top top', end: 'bottom bottom' }
  if (reducedMotion) {
    // No flying camera: hold on composed frames and dissolve between them.
    let shown = -1
    const settle = (p: number) => {
      const i = nearestStop(p * END)
      if (i === shown) return
      const first = shown === -1
      shown = i
      if (first) return void tl.time(STOPS[i].t)
      gsap.to([stage, overlay], {
        opacity: 0, duration: 0.25, overwrite: true,
        onComplete: () => {
          tl.time(STOPS[shown].t)
          gsap.to([stage, overlay], { opacity: 1, duration: 0.35 })
        },
      })
    }
    trigger = ScrollTrigger.create({ ...span, onUpdate: (s) => settle(s.progress), onRefresh: (s) => settle(s.progress) })
  } else {
    lenis = new Lenis({ lerp: 0.085, syncTouch: false })
    lenis.on('scroll', ScrollTrigger.update)
    trigger = ScrollTrigger.create({ ...span, animation: tl, scrub: tier === 'high' ? 0.5 : 0.35 })
  }
  const raf = (time: number) => lenis?.raf(time * 1000)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)

  return () => {
    gsap.ticker.remove(raf)
    gsap.ticker.remove(report)
    trigger?.kill()
    tl.kill()
    lenis?.destroy()
    lenis = trigger = null
  }
}

export const lockScroll = (locked: boolean) => {
  document.documentElement.classList.toggle('is-locked', locked)
  if (locked) lenis?.stop()
  else lenis?.start()
}

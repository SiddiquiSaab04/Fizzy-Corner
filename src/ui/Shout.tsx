import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { reducedMotion } from '../lib/quality'

/** Each line is set in the width of the thing it names: slim is narrow, boxes are wide. */
const LINES = [
  { words: ['SLIM', 'CANS'], stretch: 58, tone: '#ffc4e1' },
  { words: ['GLASS', 'BOTTLES'], stretch: 84, tone: '#c8a8ff' },
  { words: ['JUICE', 'BOXES'], stretch: 125, tone: '#f5ff3d' },
  { words: ['BENDY', 'STRAWS'], stretch: 72, tone: '#ff4cb8' },
  { words: ['NO', 'MANNERS'], stretch: 150, tone: '#a95cff' },
] as const

/**
 * The shout: capitals that always fill the screen edge to edge. Landscape sets two
 * words to a line, portrait gives every word its own. Letters are pushed up through
 * the line by scroll, squeezed, then let go.
 */
export function Shout() {
  const root = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    const el = root.current!
    const portrait = matchMedia('(max-aspect-ratio: 17/20)')
    const rows = () => el.querySelectorAll<HTMLElement>(portrait.matches ? '.shout__word' : '.shout__line')
    let width = 0
    const fit = () => {
      el.querySelectorAll<HTMLElement>('.shout__line, .shout__word').forEach((r) => { r.style.fontSize = '' })
      rows().forEach((row) => {
        row.style.fontSize = '100px'
        const letters = row.querySelectorAll<HTMLElement>('[data-letter]')
        const first = letters[0]
        const last = letters[letters.length - 1]
        row.style.fontSize = `${((100 * el.clientWidth) / (last.offsetLeft + last.offsetWidth - first.offsetLeft)) * 0.995}px`
      })
    }

    let ctx: gsap.Context | undefined
    const build = () => {
      ctx?.revert()
      fit()
      if (reducedMotion) return
      ctx = gsap.context(() => {
        rows().forEach((row) => {
          gsap.fromTo(
            row.querySelectorAll('[data-letter]'),
            { yPercent: 125, scaleX: 0.45, scaleY: 1.5 },
            {
              yPercent: 0, scaleX: 1, scaleY: 1, duration: 1, stagger: { amount: 0.9 }, ease: 'back.out(1.5)',
              scrollTrigger: { trigger: row, start: 'top 98%', end: 'top 42%', scrub: 0.4 },
            },
          )
        })
      }, el)
      ScrollTrigger.refresh()
    }

    // Only width changes the fit: a phone's address bar sliding away must not.
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      build()
    })
    watch.observe(el)
    portrait.addEventListener('change', build)
    let alive = true
    void document.fonts.load('900 100px "Anybody Variable"').then(() => document.fonts.ready).then(() => { if (alive) build() })
    return () => {
      alive = false
      watch.disconnect()
      portrait.removeEventListener('change', build)
      ctx?.revert()
    }
  }, [])

  return (
    <h2 ref={root} className="shout" data-shout>
      <span className="sr-only">Slim cans, glass bottles, juice boxes, bendy straws, no manners.</span>
      {LINES.map(({ words, stretch, tone }) => (
        <span key={words[0]} className="shout__line" style={{ fontStretch: `${stretch}%`, color: tone }} aria-hidden="true">
          {words.map((word) => (
            <span key={word} className="shout__word">
              {[...word].map((ch, i) => <span key={i} data-letter>{ch}</span>)}
            </span>
          ))}
        </span>
      ))}
    </h2>
  )
}

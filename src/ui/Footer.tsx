import { forwardRef, useRef, type PointerEvent } from 'react'
import { motion } from 'framer-motion'
import { END } from '../experience/timeline'
import { reducedMotion } from '../lib/quality'
import { goTo } from '../lib/scroll'
import { LINKS } from './Header'
import { Shout } from './Shout'

const SHAPES = [
  { name: 'Slim cans', t: 23 },
  { name: 'Glass bottles', t: 77.5 },
  { name: 'Juice boxes', t: 107 },
]

const rise = { hidden: { y: '112%' }, shown: { y: 0 } }
const REST = 86

/** The name in full width type. Letters near the cursor take a breath and swell. */
function Wordmark() {
  const ref = useRef<HTMLParagraphElement>(null)
  const swell = (e: PointerEvent) => {
    if (reducedMotion || e.pointerType !== 'mouse') return
    ref.current?.querySelectorAll<HTMLElement>('[data-letter]').forEach((el) => {
      const r = el.getBoundingClientRect()
      const near = Math.max(0, 1 - Math.abs(e.clientX - r.left - r.width / 2) / (innerWidth * 0.16))
      el.style.fontStretch = `${REST - 26 + near * near * 84}%`
    })
  }
  const settle = () => ref.current?.querySelectorAll<HTMLElement>('[data-letter]').forEach((el) => { el.style.fontStretch = '' })
  return (
    <motion.p
      ref={ref} className="footer__mark" aria-hidden="true" onPointerMove={swell} onPointerLeave={settle}
      initial="hidden" whileInView="shown" viewport={{ amount: 0.4 }} transition={{ staggerChildren: 0.045 }}
    >
      {['FIZZY', 'CORNER'].map((word) => (
        <span key={word} className="footer__word">
          {[...word].map((ch, i) => (
            <motion.span key={i} data-letter variants={reducedMotion ? undefined : rise} transition={{ type: 'spring', duration: 0.9, bounce: 0.35 }}>{ch}</motion.span>
          ))}
        </span>
      ))}
    </motion.p>
  )
}

/** The last pour: dark soda rises over the final frame. */
export const Footer = forwardRef<HTMLElement>(function Footer(_, ref) {
  return (
    <footer className="footer" ref={ref}>
      <svg className="footer__wave" viewBox="0 0 2880 120" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 62C180 8 340 10 520 48s300 58 470 18S1270 2 1440 62s340-52 520-14 300 58 470 18 280-64 450-4v58H0Z" />
      </svg>
      <Shout />
      <div className="footer__end">
      <div className="footer__body">
        <p className="footer__line">If it holds juice, you'll find it round our corner.</p>
        <nav className="footer__cols" aria-label="Footer">
          <div>
            <h2>Flavours</h2>
            <ul>{LINKS.slice(0, 3).map((l) => <li key={l.name}><button type="button" onClick={() => goTo(l.t)}>{l.name}</button></li>)}</ul>
          </div>
          <div>
            <h2>Shapes</h2>
            <ul>{SHAPES.map((l) => <li key={l.name}><button type="button" onClick={() => goTo(l.t)}>{l.name}</button></li>)}</ul>
          </div>
          <div>
            <h2>The corner</h2>
            <ul>
              <li><button type="button" onClick={() => goTo(92.5)}>Our theory</button></li>
              <li><button type="button" onClick={() => goTo(END)}>Shake a can</button></li>
              <li><button type="button" onClick={() => goTo(0)}>Back to the top</button></li>
            </ul>
          </div>
        </nav>
      </div>
      <Wordmark />
      <p className="footer__legal">© {new Date().getFullYear()} Fizzy Corner. Shake responsibly.</p>
      </div>
    </footer>
  )
})

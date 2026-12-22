import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Logo } from '../brand/Logo'
import { END } from '../experience/timeline'
import { goTo, lockScroll, onStory } from '../lib/scroll'
import { setSound } from '../lib/sound'
import { Magnetic } from './Magnetic'

/** Where each link lands, and the stretch of film over which it counts as current. */
export const LINKS = [
  { name: 'Strawberry', t: 23, span: [8, 30] },
  { name: 'Pomegranate', t: 46.5, span: [30, 53] },
  { name: 'Orange', t: 68.5, span: [53, 72] },
  { name: 'Our theory', t: 92.5, span: [80, 98] },
  { name: 'All the juice', t: 107, span: [98, 110] },
] as const

export function Header() {
  const [current, setCurrent] = useState(-1)
  const [open, setOpen] = useState(false)
  const [sound, toggle] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)

  useEffect(() => onStory((t) => setCurrent(LINKS.findIndex(({ span }) => t >= span[0] && t < span[1]))), [])
  useEffect(() => {
    if (!open) return
    lockScroll(true)
    const trigger = menuButton.current
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('keydown', onKey)
      lockScroll(false)
      trigger?.focus({ preventScroll: true })
    }
  }, [open])

  const visit = (t: number) => {
    setOpen(false)
    // Let the menu unlock scrolling first.
    setTimeout(() => goTo(t), 30)
  }

  return (
    <>
      <header className="header">
        <a className="header__logo" href="#" aria-label="Fizzy Corner, back to the start" onClick={(e) => { e.preventDefault(); visit(0) }}>
          <motion.span layoutId="logo" transition={{ type: 'spring', duration: 1.1, bounce: 0.22 }}><Logo /></motion.span>
        </a>
        <motion.div className="header__rest" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.8, ease: [0.2, 0.9, 0.3, 1] }}>
          <nav className="header__links" aria-label="Main">
            {LINKS.map((l, i) => (
              <button key={l.name} type="button" aria-current={i === current ? 'true' : undefined} onClick={() => visit(l.t)}>{l.name}</button>
            ))}
          </nav>
          <button type="button" className="sound" aria-pressed={sound} aria-label="Fizz sound" onClick={() => { setSound(!sound); toggle(!sound) }}>
            <span className="sound__bubbles" aria-hidden="true"><i /><i /><i /></span>
            <span className="sound__text">{sound ? 'Fizz on' : 'Fizz off'}</span>
          </button>
          <Magnetic className="header__cta" onClick={() => visit(END)}>Pop one</Magnetic>
          <button type="button" ref={menuButton} className="header__menu" aria-expanded={open} onClick={() => setOpen(true)}>Menu</button>
        </motion.div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            className="menu" role="dialog" aria-modal="true" aria-label="Menu"
            initial={{ clipPath: 'circle(0% at 88% 4%)' }} animate={{ clipPath: 'circle(150% at 88% 4%)' }} exit={{ clipPath: 'circle(0% at 88% 4%)' }}
            transition={{ duration: 0.65, ease: [0.6, 0, 0.2, 1] }}
          >
            <button type="button" className="menu__close" autoFocus onClick={() => setOpen(false)}>Close</button>
            <ul>
              {[...LINKS, { name: 'Pop one', t: END }].map((l, i) => (
                <li key={l.name}>
                  <motion.button type="button" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ delay: 0.18 + i * 0.06, duration: 0.6, ease: [0.2, 0.9, 0.3, 1] }} onClick={() => visit(l.t)}>
                    {l.name}
                  </motion.button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

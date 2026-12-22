import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import gsap from 'gsap'
import { Logo } from './brand/Logo'
import type { FlavourId } from './brand/palette'
import { L } from './experience/state'
import { hasWebGL, reducedMotion } from './lib/quality'
import { lockScroll, startStory } from './lib/scroll'
import { Fallback } from './ui/Fallback'
import { Footer } from './ui/Footer'
import { Header } from './ui/Header'
import { Overlay, Transcript } from './ui/Overlay'
import { Straw } from './ui/Straw'

const Stage = lazy(() => import('./experience/Stage'))

function Experience() {
  const overlay = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const runway = useRef<HTMLDivElement>(null)
  const footer = useRef<HTMLElement>(null)
  const [ready, setReady] = useState(false)
  const [flavour, setFlavour] = useState<FlavourId>(0)
  const onReady = useCallback(() => setReady(true), [])

  useEffect(() => startStory(overlay.current!, stage.current!, runway.current!, footer.current!), [])
  useEffect(() => {
    lockScroll(!ready)
    if (!ready) return
    const t = gsap.to(L, { intro: 1, duration: reducedMotion ? 0.01 : 2.6, ease: 'power3.out', delay: reducedMotion ? 0 : 0.25 })
    return () => void t.kill()
  }, [ready])
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      L.px = (e.clientX / innerWidth) * 2 - 1
      L.py = 1 - (e.clientY / innerHeight) * 2
    }
    addEventListener('pointermove', move, { passive: true })
    return () => removeEventListener('pointermove', move)
  }, [])

  return (
    <>
      {ready && <Header />}
      <Transcript />
      <div className="stage" ref={stage} aria-hidden="true">
        <Suspense fallback={null}><Stage onReady={onReady} /></Suspense>
      </div>
      <Overlay ref={overlay} flavour={flavour} onFlavour={setFlavour} />
      <div className="runway" ref={runway} aria-hidden="true" />
      <Footer ref={footer} />

      <AnimatePresence>
        {!ready && (
          <motion.div className="curtain" exit={{ opacity: 0 }} transition={{ duration: 0.7, ease: 'easeOut' }}>
            <motion.div layoutId="logo" className="curtain__logo"><Logo /></motion.div>
            <span className="sr-only" role="status">Loading Fizzy Corner</span>
          </motion.div>
        )}
      </AnimatePresence>
      {ready && (
        <motion.div className="chrome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4, duration: 0.8 }}>
          <Straw />
        </motion.div>
      )}
    </>
  )
}

export function App() {
  const [webgl] = useState(() => hasWebGL)
  return webgl ? <Experience /> : <Fallback />
}

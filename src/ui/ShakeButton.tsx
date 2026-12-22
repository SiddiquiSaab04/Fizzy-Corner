import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import gsap from 'gsap'
import { FLAVOURS, type FlavourId } from '../brand/palette'
import { L, pickFlavour } from '../experience/state'
import { reducedMotion } from '../lib/quality'
import { popSound, setPressure } from '../lib/sound'
import { Magnetic } from './Magnetic'

type Phase = 'idle' | 'holding' | 'full' | 'short' | 'popped'

const LINE: Record<Phase, string> = {
  idle: 'Go on. You were always told not to.',
  holding: 'Keep going.',
  full: 'Now let go.',
  short: 'That was a nudge. Hold it down.',
  popped: 'There it is.',
}

/** Hold to build pressure, release to pop. The whole brand idea in one button. */
export function ShakeButton({ flavour, onFlavour }: { flavour: FlavourId; onFlavour: (f: FlavourId) => void }) {
  const [phase, setPhase] = useState<Phase>('idle')
  const tweens = useRef<gsap.core.Tween[]>([])
  const held = useRef(false)

  const run = (...next: gsap.core.Tween[]) => {
    tweens.current.forEach((t) => t.kill())
    tweens.current = next
  }
  const reset = useCallback(() => {
    run()
    Object.assign(L, { pop: 0, shake: 0 })
    run(gsap.to(L, { opened: 0, duration: 0.5 }))
    setPressure(0)
    setPhase('idle')
  }, [])
  useEffect(() => reset(), [flavour, reset])

  const pop = () => {
    popSound()
    setPressure(0)
    navigator.vibrate?.(40)
    run()
    run(
      gsap.to(L, { shake: 0, duration: 0.12 }),
      gsap.to(L, { opened: 1, duration: 0.35, ease: 'back.out(3)' }),
      gsap.fromTo(L, { pop: 0.001 }, { pop: 1, duration: reducedMotion ? 0.01 : 2.8, ease: 'power1.out' }),
    )
    setPhase('popped')
  }
  const press = () => {
    if (held.current) return
    if (phase === 'popped') {
      const next = ((flavour + 1) % 3) as FlavourId
      pickFlavour(next)
      onFlavour(next)
      return
    }
    if (reducedMotion) return pop()
    held.current = true
    setPhase('holding')
    run()
    run(gsap.to(L, { shake: 1, duration: 1.5, ease: 'power1.in', onUpdate: () => setPressure(L.shake), onComplete: () => setPhase('full') }))
  }
  const release = () => {
    if (!held.current) return
    held.current = false
    if (L.shake > 0.3) return pop()
    run()
    run(gsap.to(L, { shake: 0, duration: 0.4 }))
    setPressure(0)
    setPhase('short')
  }

  const isKey = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter'
  const nextName = FLAVOURS[(flavour + 1) % 3].name.toLowerCase()
  return (
    <>
      <p className="finale__line" aria-live="polite">{LINE[phase]}</p>
      <Magnetic
        className="shake" data-phase={phase}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press() }}
        onPointerUp={release} onPointerCancel={release}
        onKeyDown={(e) => { if (isKey(e)) { e.preventDefault(); if (!e.repeat) press() } }}
        onKeyUp={(e) => { if (isKey(e)) release() }}
        onBlur={release}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span className="shake__fill" aria-hidden="true" />
        <span className="shake__label">{phase === 'popped' ? `Shake the ${nextName}` : reducedMotion ? 'Pop it' : 'Hold to shake'}</span>
      </Magnetic>
    </>
  )
}

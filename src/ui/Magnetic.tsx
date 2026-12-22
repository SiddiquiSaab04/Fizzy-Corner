import { motion, useMotionValue, useSpring, type HTMLMotionProps } from 'framer-motion'
import { reducedMotion } from '../lib/quality'

/** A button that leans toward the cursor and springs back when it leaves. */
export function Magnetic({ pull = 0.3, children, ...rest }: HTMLMotionProps<'button'> & { pull?: number }) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const spring = { stiffness: 260, damping: 16, mass: 0.6 }
  const sx = useSpring(x, spring)
  const sy = useSpring(y, spring)
  return (
    <motion.button
      type="button"
      {...rest}
      style={{ ...rest.style, x: sx, y: sy }}
      onPointerMove={(e) => {
        if (reducedMotion || e.pointerType !== 'mouse') return
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - r.left - r.width / 2) * pull)
        y.set((e.clientY - r.top - r.height / 2) * pull)
      }}
      onPointerLeave={(e) => {
        x.set(0)
        y.set(0)
        rest.onPointerLeave?.(e)
      }}
    >
      {children}
    </motion.button>
  )
}

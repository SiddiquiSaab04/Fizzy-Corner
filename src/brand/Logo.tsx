import { useMemo } from 'react'
import { CAP, linePath } from './glyphs'

/** The mark: two lines squeezed to one width, with the O in CORNER already going off. */
export function Logo({ className }: { className?: string }) {
  const { fizzy, corner, k, height } = useMemo(() => {
    const fizzy = linePath('FIZZY', 0.42)
    const corner = linePath('CORNER', 0, [0.2, 0.92, 0.2, 0.2, 0.2, 0.2])
    const k = fizzy.width / corner.width
    return { fizzy, corner, k, height: CAP + 0.06 + CAP * k }
  }, [])
  return (
    <svg className={className} viewBox={`0 -0.02 ${fizzy.width.toFixed(3)} ${(height + 0.04).toFixed(3)}`} role="img" aria-label="Fizzy Corner">
      <path d={fizzy.d} fill="currentColor" />
      <path d={corner.d} fill="currentColor" transform={`translate(0 ${CAP + 0.06}) scale(${k})`} />
    </svg>
  )
}

import { useEffect, useRef, useState } from 'react'
import { END, STOPS } from '../experience/timeline'
import { goTo, onStory } from '../lib/scroll'

/** Navigation as a drinking straw that fills as you go. */
export function Straw() {
  const level = useRef<HTMLSpanElement>(null)
  const [stop, setStop] = useState(0)
  useEffect(
    () =>
      onStory((t, s) => {
        if (level.current) level.current.style.transform = `scaleY(${(t / END).toFixed(4)})`
        setStop(s)
      }),
    [],
  )
  return (
    <nav className="straw" aria-label="Jump through the story">
      <span className="straw__tube" aria-hidden="true">
        <span className="straw__level" ref={level} />
      </span>
      <ol>
        {STOPS.map((s, i) => (
          <li key={s.name} style={{ top: `${(s.t / END) * 100}%` }}>
            <button type="button" aria-current={i === stop ? 'step' : undefined} onClick={() => goTo(s.t)}>
              <span className="straw__name">{s.name}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}

import { forwardRef, type ReactNode } from 'react'
import { FLAVOURS, type FlavourId } from '../brand/palette'
import { pickFlavour } from '../experience/state'
import { ShakeButton } from './ShakeButton'

/** One masked line. GSAP slides the inner span, the outer one clips it. */
const Line = ({ children }: { children: ReactNode }) => (
  <span className="mask"><span data-line>{children}</span></span>
)

/** The theory itself. Each product name is set in the colour of the thing it names. */
const THEORY: [string, string?][] = [
  ['We'], ['have'], ['a'], ['theory.'], ['Everything'], ['tastes'], ['better'], ['with'], ['bubbles'], ['and'], ['a'], ['bit'], ['of'], ['nerve.'],
  ['So'], ['we'], ['fill'], ['cans,', 'can'], ['we'], ['fill'], ['bottles,', 'bottle'], ['we'], ['fill'], ['little'], ['boxes', 'box'], ['with'], ['bendy'], ['straws.'],
  ['All'], ['kinds'], ['of'], ['juice,'], ['one'], ['corner.'],
]

type Props = { flavour: FlavourId; onFlavour: (f: FlavourId) => void }

export const Overlay = forwardRef<HTMLDivElement, Props>(function Overlay({ flavour, onFlavour }, ref) {
  const choose = (i: FlavourId) => { pickFlavour(i); onFlavour(i) }
  return (
    <div className="overlay" ref={ref}>
      <div className="copy copy--hero" data-copy="hero">
        <p className="say">
          <Line>Fruit soda with one hypothesis:</Line>
          <Line>more is more.</Line>
        </p>
        <p className="hint"><Line>Scroll to dive in</Line></p>
      </div>

      <div className="copy copy--left" data-copy="strawberry">
        <p className="name"><Line>The loud</Line><Line>one</Line></p>
        <p className="say">
          <Line>Strawberry turns up early,</Line>
          <Line>knows every chorus and leaves</Line>
          <Line>lipstick on the glass.</Line>
        </p>
      </div>

      <div className="notes" data-copy="notes">
        <p className="note" data-note="tab"><Line>Acid yellow tab. You can't miss it.</Line></p>
        <p className="note" data-note="rim"><Line>Bare aluminium where your lip goes.</Line></p>
        <p className="note" data-note="bead"><Line>Best served sweating.</Line></p>
      </div>

      <div className="copy copy--right" data-copy="pomegranate">
        <p className="name"><Line>The strange</Line><Line>one</Line></p>
        <p className="say">
          <Line>Pomegranate wears a crown,</Line>
          <Line>keeps its jewels on the inside</Line>
          <Line>and never explains itself.</Line>
        </p>
      </div>

      <div className="copy copy--left copy--low" data-copy="orange">
        <p className="name"><Line>The bright</Line><Line>one</Line></p>
        <p className="say">
          <Line>Orange is sunshine with sharp</Line>
          <Line>elbows. Named after itself.</Line>
          <Line>Of course it was.</Line>
        </p>
      </div>

      <div className="copy copy--foot" data-copy="bottles">
        <p className="say">
          <Line>Glass bottles, because</Line>
          <Line>some juice deserves</Line>
          <Line>to be stared at.</Line>
        </p>
      </div>

      <p className="theory" data-theory>
        {THEORY.map(([word, tone], i) => (
          <span key={i} className="theory__mask"><span data-word data-tone={tone}>{word}</span>{' '}</span>
        ))}
      </p>

      <div className="copy copy--range" data-copy="range">
        <p className="say"><Line>Can, box or bottle. Pick a flavour, then spin the can.</Line></p>
        <div className="picker" role="group" aria-label="Choose a flavour">
          {FLAVOURS.map((f, i) => (
            <button key={f.name} type="button" aria-pressed={flavour === i} onClick={() => choose(i as FlavourId)}>
              <Line>{f.name}</Line>
            </button>
          ))}
        </div>
      </div>

      <div className="copy copy--finale" data-copy="finale">
        <ShakeButton flavour={flavour} onFlavour={onFlavour} />
      </div>
    </div>
  )
})

/** The same story for anyone who can't see the canvas. */
export const Transcript = () => (
  <div className="sr-only">
    <h1>Fizzy Corner. Make some pop.</h1>
    <p>Fruit soda with one hypothesis: more is more. Not your average soda.</p>
    <h2>Strawberry</h2><p>The loud one, in a hot pink can.</p>
    <h2>Pomegranate</h2><p>Taste the unexpected. The strange one, in a purple can.</p>
    <h2>Orange</h2><p>Too much flavour? Never. The bright one, in an orange can.</p>
    <h2>Our theory</h2><p>Everything tastes better with bubbles and a bit of nerve. So we fill cans, we fill bottles, we fill little boxes with bendy straws. All kinds of juice, one corner.</p>
    <h2>Cans, bottles and boxes</h2><p>Good taste, bad attitude. Every flavour comes in every shape.</p>
    <h2>Pop your world</h2>
  </div>
)

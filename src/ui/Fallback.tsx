import { FLAVOURS } from '../brand/palette'
import { Logo } from '../brand/Logo'

const SHOUTED = ['Make some pop', 'Taste the unexpected', 'Too much flavour?']
const LINES = ['The loud one', 'The strange one', 'The bright one']
const SAID = [
  'Turns up early, knows every chorus and leaves lipstick on the glass.',
  'Wears a crown, keeps its jewels on the inside and never explains itself.',
  'Sunshine with sharp elbows.',
]

/** Without WebGL the story is told with stills rendered from the same scene. */
export const Fallback = () => (
  <main className="fallback">
    <Logo className="fallback__logo" />
    {FLAVOURS.map((f, i) => (
      <article key={f.name}>
        <img src={`/stills/${f.name.toLowerCase()}.webp`} alt={`${SHOUTED[i]}: a Fizzy Corner ${f.name} can surrounded by fruit`} width={1600} height={1000} loading={i ? 'lazy' : 'eager'} />
        <h2>{LINES[i]}</h2>
        <p>{f.name}. {SAID[i]}</p>
      </article>
    ))}
    <p>Cans, glass bottles and little boxes with bendy straws. All kinds of juice, one corner.</p>
  </main>
)

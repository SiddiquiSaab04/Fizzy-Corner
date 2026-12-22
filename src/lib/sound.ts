/** Everything you hear is synthesised: filtered noise for fizz, a pitch drop and a burst for the pop. */
let ctx: AudioContext | null = null
let master: GainNode
let fizz: GainNode
let noise: AudioBuffer

function boot() {
  ctx = new AudioContext()
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const d = noise.getChannelData(0)
  // Mostly quiet hiss with sparse loud grains, which is what carbonation sounds like up close.
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.012 ? 1 : 0.14)
  const src = ctx.createBufferSource()
  src.buffer = noise
  src.loop = true
  const hp = ctx.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 4200
  fizz = ctx.createGain()
  fizz.gain.value = 0.07
  src.connect(hp).connect(fizz).connect(master)
  src.start()
}

export function setSound(on: boolean) {
  if (!ctx) {
    if (!on) return
    boot()
  }
  if (on) void ctx!.resume()
  master.gain.setTargetAtTime(on ? 0.6 : 0, ctx!.currentTime, 0.15)
}

export function setPressure(p: number) {
  if (ctx) fizz.gain.setTargetAtTime(0.07 + p * 0.45, ctx.currentTime, 0.08)
}

export function popSound() {
  if (!ctx) return
  const t = ctx.currentTime
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.frequency.setValueAtTime(620, t)
  o.frequency.exponentialRampToValueAtTime(70, t + 0.13)
  g.gain.setValueAtTime(0.9, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + 0.25)
  const n = ctx.createBufferSource()
  n.buffer = noise
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.setValueAtTime(5200, t)
  f.frequency.exponentialRampToValueAtTime(1800, t + 1.4)
  const ng = ctx.createGain()
  ng.gain.setValueAtTime(1.6, t)
  ng.gain.exponentialRampToValueAtTime(0.001, t + 1.8)
  n.connect(f).connect(ng).connect(master)
  n.start(t)
  n.stop(t + 1.9)
}

import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { NeutralToneMapping, Texture, Vector3, type Mesh } from 'three'
import { onCovered } from '../lib/scroll'
import { Q, tier } from '../lib/quality'
import { Fruit, Liquid } from './Nature'
import { Bottles, Boxes, Cans } from './Products'
import { S } from './state'
import { Backdrop, Bubbles, CameraRig, Conductor, Headlines, Lights } from './World'

/** Compiles every program and uploads every texture before the curtain lifts, so nothing hitches mid-scroll. */
function Warmup({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree()
  const done = useRef(false)
  const frames = useRef(0)
  useFrame(() => {
    if (done.current || ++frames.current < 3) return
    done.current = true
    scene.traverse((o) => {
      const mats = (o as Mesh).material
      if (!mats) return
      for (const m of Array.isArray(mats) ? mats : [mats]) for (const v of Object.values(m)) if (v instanceof Texture) gl.initTexture(v)
    })
    gl.compileAsync(scene, camera).catch(() => undefined).then(onReady)
  })
  return null
}

const NOTES: Record<string, [number, number, number]> = {
  // height on the can, offset to camera right, offset toward camera
  tab: [2.28, 0.18, 0.1],
  rim: [1.75, 0.93, 0.2],
  bead: [0.1, 0.72, 0.66],
}
const right = new Vector3()
const toward = new Vector3()
const point = new Vector3()

/** Pins the packaging notes to real points on the can. */
function Notes() {
  const els = useRef<[HTMLElement, [number, number, number]][]>([])
  useEffect(() => {
    els.current = [...document.querySelectorAll<HTMLElement>('[data-note]')].map((e) => [e, NOTES[e.dataset.note!]])
  }, [])
  useFrame(({ camera, size }) => {
    if (S.t < 18 || S.t > 29) return
    right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize()
    toward.copy(camera.position).setY(0).normalize()
    for (const [el, [y, a, b]] of els.current) {
      // The leader line always runs just past the edge of the can, wherever the can is.
      point.set(0, y, 0).addScaledVector(right, 1.12).project(camera)
      const edge = ((point.x + 1) / 2) * size.width
      point.set(0, y, 0).addScaledVector(right, a).addScaledVector(toward, b).project(camera)
      el.style.transform = `translate3d(${(((point.x + 1) / 2) * size.width).toFixed(1)}px, ${(((1 - point.y) / 2) * size.height).toFixed(1)}px, 0)`
      el.style.setProperty('--lead', `${Math.max(24, edge - ((point.x + 1) / 2) * size.width).toFixed(0)}px`)
    }
  })
  return null
}

export default function Stage({ onReady }: { onReady: () => void }) {
  const top = Math.min(devicePixelRatio, Q.dpr[1])
  const [dpr, setDpr] = useState(top)
  const [covered, setCovered] = useState(false)
  useEffect(() => onCovered(setCovered), [])
  return (
    <Canvas
      frameloop={covered ? 'never' : 'always'}
      dpr={dpr}
      shadows={Q.shadows ? 'percentage' : false}
      camera={{ fov: 32, near: 0.1, far: 60, position: [0, 0, 12] }}
      gl={{ antialias: tier !== 'low', powerPreference: 'high-performance', alpha: false, stencil: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = NeutralToneMapping
        gl.toneMappingExposure = 1.12
        gl.transmissionResolutionScale = 0.6
        if (import.meta.env.DEV) Object.assign(window, { __gl: gl })
      }}
    >
      <PerformanceMonitor onChange={({ factor }) => setDpr(+(Q.dpr[0] + (top - Q.dpr[0]) * factor).toFixed(2))} flipflops={4} factor={1} step={0.2} />
      <Conductor />
      <CameraRig />
      <Backdrop />
      <Lights />
      <Headlines />
      <Cans />
      <Bottles />
      <Boxes />
      <Fruit />
      <Liquid />
      <Bubbles />
      <Notes />
      <Warmup onReady={onReady} />
    </Canvas>
  )
}

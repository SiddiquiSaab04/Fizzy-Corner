import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useCursor } from '@react-three/drei'
import { Color, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type Texture } from 'three'
import { FLAVOURS, INK } from '../brand/palette'
import { Q, reducedMotion } from '../lib/quality'
import { clamp01, mix, smooth } from '../lib/track'
import { bottleCap, bottleGlass, bottleJuice, bottleWrap, boxEnds, boxSleeve, boxStraw, CAN_H, canBody, canMetal, canMouth, canTab } from './geometry'
import { bottleLabel, boxTexture, canTextures, condensation } from './label'
import { shared } from './shaders'
import { L, S } from './state'
import { activeCan, CAN_WINDOW, readCan, type ProductPose } from './timeline'

const LID = 4.585 - CAN_H / 2
const TAU = Math.PI * 2

/** Printed aluminium under a wet clear coat. Each bead of condensation bends the artwork beneath it. */
function canMaterial(map: Texture, finish: Texture, drops: Texture) {
  const m = new MeshPhysicalMaterial({
    map, roughnessMap: finish, metalnessMap: finish, roughness: 1, metalness: 1,
    color: '#f2f2f2', normalMap: drops, clearcoat: 1, clearcoatRoughness: 0.07, clearcoatNormalMap: drops, envMapIntensity: 1.35,
  })
  m.normalScale.set(0.55, 0.55)
  m.clearcoatNormalScale.set(1, 1)
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `vec4 bead = texture2D(normalMap, vNormalMapUv);
       vec2 lens = (bead.xy * 2.0 - 1.0) * bead.a;
       diffuseColor *= texture2D(map, vMapUv - lens * vec2(0.012, 0.017));
       diffuseColor.rgb *= 1.0 + bead.a * 0.12 - length(lens) * 0.16;`,
    )
  }
  return m
}

type Carousel = { x: number; y: number; z: number; front: number }
function carousel(i: number, out: Carousel) {
  const a = ((i - L.carousel) * TAU) / 3
  const r = L.portrait ? 1.9 : 4.5
  out.front = (Math.cos(a) + 1) / 2
  out.x = Math.sin(a) * r
  out.y = (1 - out.front) * 0.5
  out.z = (Math.cos(a) - 1) * r
  return out
}

/**
 * Nine products on one tilted ring around the theory text: the near side swings low and large,
 * the far side climbs up and away, and the middle of the frame stays clear for reading.
 */
type Seat = { x: number; y: number; z: number; tilt: number; turn: number; s: number }
const seat = {} as Seat
function ring(flavour: number, kind: 0 | 1 | 2) {
  const k = flavour * 3 + kind
  const a = (k / 9) * TAU + (S.t - 80) * 0.1 + (reducedMotion ? 0 : shared.uTime.value * 0.03)
  const near = Math.sin(a)
  seat.x = Math.cos(a) * (L.portrait ? 2.5 : 5.9)
  seat.y = near > 0 ? near * (L.portrait ? -4.3 : -2.75) : near * (L.portrait ? -4.9 : -3.05)
  seat.z = near * 2.9 - 1.4
  seat.tilt = Math.sin(k * 2.4 + a) * 0.28
  seat.turn = Math.sin(k * 1.7 + shared.uTime.value * 0.3) * 0.4
  seat.s = L.portrait ? 0.42 : 0.42
  return seat
}

/** Horizontal drag spins whichever can is on stage. Vertical movement still scrolls. */
function useSpin(i: number) {
  const { gl } = useThree()
  return useMemo(() => {
    let last = 0
    let lastT = 0
    const move = (e: PointerEvent) => {
      const dx = e.clientX - last
      const dt = Math.max(0.008, (e.timeStamp - lastT) / 1000)
      last = e.clientX
      lastT = e.timeStamp
      L.drag[i] += dx * 0.011
      L.spin[i] = mix(L.spin[i], (dx * 0.011) / dt, 0.35)
    }
    const up = () => {
      L.dragging = false
      gl.domElement.style.cursor = ''
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
    }
    return {
      down(e: ThreeEvent<PointerEvent>) {
        if (activeCan(S.t) !== i) return
        e.stopPropagation()
        last = e.nativeEvent.clientX
        lastT = e.nativeEvent.timeStamp
        L.dragging = true
        L.spin[i] = 0
        addEventListener('pointermove', move)
        addEventListener('pointerup', up)
        addEventListener('pointercancel', up)
      },
      up,
    }
  }, [gl, i])
}

/** Height the range stands at, leaving air for the headline above and the picker below. */
const FLOOR = 0

const p = {} as ProductPose
const c = {} as Carousel

/** Glass for devices that skip real refraction: clear face-on, dense and bright at the edges. */
function thinGlass(tint: string) {
  const m = new MeshPhysicalMaterial({ color: tint, transparent: true, roughness: 0.02, ior: 1.9, envMapIntensity: 1.8, depthWrite: false })
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
       float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 1.8);
       float shine = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);
       gl_FragColor.rgb *= 1.0 - rim * 0.35;
       gl_FragColor.a = clamp(0.2 + rim * 0.75 + smoothstep(1.0, 2.2, shine) * 0.7, 0.0, 1.0);`,
    )
  }
  return m
}

type Shared = { body: ReturnType<typeof canBody>; metal: ReturnType<typeof canMetal>; tab: ReturnType<typeof canTab>; mouth: ReturnType<typeof canMouth>; drops: Texture; alu: MeshStandardMaterial; dark: MeshStandardMaterial }

function Can({ i, parts }: { i: number; parts: Shared }) {
  const root = useRef<Group>(null!)
  const spin = useRef<Group>(null!)
  const tab = useRef<Group>(null!)
  const mouth = useRef<Mesh>(null!)
  const [over, setOver] = useState(false)
  useCursor(over, 'grab')
  const drag = useSpin(i)
  const { body, tabMat } = useMemo(() => {
    const t = canTextures(i)
    return {
      body: canMaterial(t.map, t.finish, parts.drops),
      tabMat: new MeshStandardMaterial({ color: FLAVOURS[i].tab, metalness: 0.75, roughness: 0.28, envMapIntensity: 1.4 }),
    }
  }, [i, parts])
  useEffect(
    () => () => {
      drag.up()
      body.map?.dispose()
      body.roughnessMap?.dispose()
      body.dispose()
      tabMat.dispose()
    },
    [body, tabMat, drag],
  )

  useFrame(({ clock }, dt) => {
    const time = reducedMotion ? 0 : clock.elapsedTime
    readCan(i, S.t, p)
    carousel(i, c)
    const r = S.range
    const f = smooth(S.fin)
    let { x, y, z, rx, ry, rz, s } = p
    if (S.ring > 0) {
      const q = ring(i, 0)
      const e = S.ring
      x = mix(x, q.x, e)
      y = mix(y, q.y, e)
      z = mix(z, q.z, e)
      rx = mix(rx, 0.08, e)
      ry = mix(ry, 4 * Math.PI + q.turn, e)
      rz = mix(rz, q.tilt, e)
      s = mix(s, q.s, e)
    }
    if (r > 0) {
      const gap = L.portrait ? 0.98 : 2.05
      const cs = (L.portrait ? 0.56 : 0.76) * mix(0.78, 1, c.front)
      x = mix(x, c.x - gap * mix(0.8, 1, c.front), r)
      y = mix(y, c.y + FLOOR, r)
      z = mix(z, c.z, r)
      rx = mix(rx, 0.04, r)
      rz = mix(rz, 0.07, r)
      ry = mix(ry, 4 * Math.PI, r)
      s = mix(s, cs, r)
      // Finale: the chosen can takes centre stage, the others sink away.
      const w = L.weights[i]
      x = mix(x, 0, f * w)
      y = mix(y, mix(-9, L.portrait ? 0.5 : 0.42, smooth(w)), f)
      z = mix(z, 0, f * w)
      s = mix(s, L.portrait ? 0.88 : 0.94, f * w)
      rz = mix(rz, -0.12, f)
      ry += f * TAU
    }
    const [from, until] = CAN_WINDOW[i]
    root.current.visible = (S.t > from && S.t < until) || (S.ring > 0.001 && Math.abs(y) < 8.8)
    if (!root.current.visible) return
    const active = activeCan(S.t) === i
    const rattle = active ? L.shake * L.shake : 0
    const bob = 1 - rattle
    root.current.position.set(
      x + (Math.random() - 0.5) * rattle * 0.2,
      y + Math.sin(time * 0.9 + i * 2) * 0.09 * bob + (Math.random() - 0.5) * rattle * 0.14 + (active && L.pop > 0 ? Math.sin(clamp01(L.pop * 2.2) * Math.PI) * -0.35 : 0),
      z,
    )
    root.current.rotation.set(
      rx + Math.sin(time * 0.7 + i) * 0.03 + (active ? -L.sy * 0.1 : 0),
      0,
      rz + Math.sin(time * 0.55 + i * 1.7) * 0.025 + Math.sin(shared.uTime.value * 46) * rattle * 0.09 + (active ? -L.sx * 0.05 : 0),
    )
    if (i === 0) {
      // Entrance: up from below with a full spin.
      const k = 1 - L.intro
      root.current.position.y -= k * 1.4
      ry += k * -5
    }
    root.current.scale.setScalar(s * (1 + (active && over ? 0.015 : 0)))
    // Slow idle turn keeps the metal alive; it swings rather than spins so the front stays readable.
    spin.current.rotation.y = ry + L.drag[i] + Math.sin(time * 0.35 + i) * 0.07
    const open = active && S.t > 108 ? L.opened : 0
    tab.current.rotation.x = -open * 0.95
    mouth.current.visible = open > 0.15
    void dt
  })

  return (
    <group ref={root}>
      <group ref={spin}>
        <mesh
          geometry={parts.body} material={body} castShadow={Q.shadows} receiveShadow={Q.shadows} onPointerDown={drag.down}
          onPointerOver={() => { if (activeCan(S.t) === i) { setOver(true); L.hover = 1 } }}
          onPointerOut={() => { setOver(false); L.hover = 0 }}
        />
        <mesh geometry={parts.metal} material={parts.alu} receiveShadow={Q.shadows} />
        <group ref={tab} position={[0, LID, 0]}>
          <mesh geometry={parts.tab} material={tabMat} rotation-y={Math.PI} castShadow={Q.shadows} />
        </group>
        <mesh ref={mouth} geometry={parts.mouth} material={parts.dark} position={[0, LID - 0.02, -0.36]} visible={false} />
      </group>
    </group>
  )
}

export function Cans() {
  const parts = useMemo<Shared>(
    () => ({
      body: canBody(), metal: canMetal(), tab: canTab(), mouth: canMouth(), drops: condensation(),
      alu: new MeshStandardMaterial({ color: '#E4E7EE', metalness: 1, roughness: 0.24, envMapIntensity: 1.3 }),
      dark: new MeshStandardMaterial({ color: '#14000c', roughness: 0.5 }),
    }),
    [],
  )
  useEffect(() => () => Object.values(parts).forEach((x) => x.dispose()), [parts])
  return <>{[0, 1, 2].map((i) => <Can key={i} i={i} parts={parts} />)}</>
}

/* -------------------------------------------------------------- bottles */

const b = {} as Carousel

export function Bottles() {
  const refs = useRef<Group[]>([])
  const geo = useMemo(() => ({ glass: bottleGlass(), juice: bottleJuice(), wrap: bottleWrap(), cap: bottleCap() }), [])
  const mats = useMemo(
    () =>
      FLAVOURS.map((fl, i) => ({
        glass: Q.glass
          ? new MeshPhysicalMaterial({
              color: fl.glass, transmission: 1, thickness: 0.35, ior: 1.46, roughness: 0.03, attenuationColor: fl.glass, attenuationDistance: 2.5,
              clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5, specularIntensity: 1,
            })
          : thinGlass(fl.glass),
        juice: new MeshPhysicalMaterial({ color: new Color(fl.juice).multiplyScalar(0.55), roughness: 0.18, emissive: fl.juice, emissiveIntensity: 0.2, envMapIntensity: 0.5 }),
        wrap: new MeshPhysicalMaterial({ map: bottleLabel(i), color: '#d2d2d2', roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.2, side: 2 }),
        cap: new MeshStandardMaterial({ color: fl.tab, metalness: 0.7, roughness: 0.3, envMapIntensity: 1.3, side: 2 }),
      })),
    [],
  )
  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose())
      mats.forEach((m) => {
        m.wrap.map?.dispose()
        Object.values(m).forEach((x) => x.dispose())
      })
    },
    [geo, mats],
  )
  useFrame(({ clock }) => {
    const time = reducedMotion ? 0 : clock.elapsedTime
    for (let i = 0; i < 3; i++) {
      const g = refs.current[i]
      if (!g) continue
      const order = [1, 0, 2][i]
      const rise = smooth(clamp01(S.bottles * 1.5 - order * 0.25))
      const off = i - 1
      g.visible = S.bottles > 0.01 && S.fin < 0.98
      if (!g.visible) continue
      const spread = L.portrait ? 1.28 : 2.75
      carousel(i, b)
      const r = S.range
      const k = L.portrait ? 0.98 : 2.05
      const cs = (L.portrait ? 0.5 : 0.68) * mix(0.78, 1, b.front)
      const q = ring(i, 1)
      const e = S.ring
      g.position.set(
        mix(mix(off * spread, q.x, e), b.x + k * mix(0.8, 1, b.front), r),
        mix(mix(mix(-10, L.portrait ? -1.2 - 0.5 * Math.abs(off) : off === 0 ? -1.15 : -1.4, rise), q.y, e), b.y + FLOOR - 0.02, r) + Math.sin(time * 0.8 + i * 1.9) * 0.08 - smooth(S.fin) * 11,
        mix(mix(off === 0 ? 0.8 : -0.6, q.z, e), b.z - 0.5, r),
      )
      g.rotation.set(mix((1 - rise) * 0.6, 0.02, r), (1 - rise) * 4 + (S.t - 77) * 0.07 * (1 - e) + off * 0.12 * (1 - e) + q.turn * e * (1 - r) + Math.sin(time * 0.4 + i) * 0.1, mix(mix(-off * 0.13, q.tilt, e), -0.06, r))
      g.scale.setScalar(mix(mix(L.portrait ? 0.62 : 0.98, q.s * 0.92, e), cs, r))
    }
  })
  return (
    <>
      {mats.map((m, i) => (
        <group key={i} ref={(g) => { if (g) refs.current[i] = g }} visible={false}>
          <mesh geometry={geo.juice} material={m.juice} />
          <mesh geometry={geo.wrap} material={m.wrap} />
          <mesh geometry={geo.cap} material={m.cap} />
          <mesh geometry={geo.glass} material={m.glass} renderOrder={2} />
        </group>
      ))}
    </>
  )
}

/* ---------------------------------------------------------- juice boxes */

const SLEEVE = [INK.baby, INK.lavender, INK.acid]
const x3 = {} as Carousel

export function Boxes() {
  const refs = useRef<Group[]>([])
  const geo = useMemo(() => ({ sleeve: boxSleeve(), ends: boxEnds(), straws: [INK.shock, INK.purple, INK.orange].map(boxStraw) }), [])
  const mats = useMemo(
    () => ({
      sleeve: FLAVOURS.map((_, i) => new MeshPhysicalMaterial({ map: boxTexture(i), color: '#cfcfcf', roughness: 0.34, clearcoat: Q.coat ? 0.5 : 0, clearcoatRoughness: 0.25, envMapIntensity: 0.8 })),
      ends: SLEEVE.map((c) => new MeshStandardMaterial({ color: new Color(c).multiplyScalar(0.72), roughness: 0.4 })),
      straw: new MeshStandardMaterial({ vertexColors: true, color: '#d8d8d8', roughness: 0.25 }),
    }),
    [],
  )
  useEffect(
    () => () => {
      ;[geo.sleeve, geo.ends, ...geo.straws, ...mats.sleeve, ...mats.ends, mats.straw].forEach((d) => d.dispose())
      mats.sleeve.forEach((m) => m.map?.dispose())
    },
    [geo, mats],
  )
  useFrame(({ clock }) => {
    const time = reducedMotion ? 0 : clock.elapsedTime
    const e = S.ring
    const r = S.range
    for (let i = 0; i < 3; i++) {
      const g = refs.current[i]
      if (!g) continue
      g.visible = e > 0.001 && S.fin < 0.98
      if (!g.visible) continue
      const q = ring(i, 2)
      carousel(i, x3)
      // Boxes tumble up from under the frame to take their seats.
      g.position.set(
        mix(q.x * 1.3, mix(q.x, x3.x, r), e),
        mix(-11 - i * 2, mix(q.y, x3.y + FLOOR - 0.55, r), e) + Math.sin(time * 0.85 + i * 2.3) * 0.08 - smooth(S.fin) * 11,
        mix(q.z, mix(q.z, x3.z + (L.portrait ? 0.4 : 0.9), r), e),
      )
      g.rotation.set(mix(2.4 * (1 - e), 0.05, r), (1 - e) * 5 + mix(q.turn + 0.25, 0.32, r) + Math.sin(time * 0.5 + i) * 0.06, mix(q.tilt, 0.05, r))
      g.scale.setScalar(mix(q.s * 1.35, (L.portrait ? 0.5 : 0.72) * mix(0.78, 1, x3.front), r))
    }
  })
  return (
    <>
      {[0, 1, 2].map((i) => (
        <group key={i} ref={(g) => { if (g) refs.current[i] = g }} visible={false}>
          <mesh geometry={geo.sleeve} material={mats.sleeve[i]} castShadow={Q.shadows} receiveShadow={Q.shadows} />
          <mesh geometry={geo.ends} material={mats.ends[i]} />
          <mesh geometry={geo.straws[i]} material={mats.straw} castShadow={Q.shadows} />
        </group>
      ))}
    </>
  )
}

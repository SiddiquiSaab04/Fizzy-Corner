import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferGeometry, Color, Group, InstancedMesh, Material, MeshPhysicalMaterial, Object3D, PerspectiveCamera,
  PlaneGeometry, SphereGeometry, Vector3, DoubleSide, FrontSide, type MeshPhysicalMaterialParameters,
} from 'three'
import { Q, reducedMotion } from '../lib/quality'
import { clamp01, mix, smooth } from '../lib/track'
import { arilGeo, orangeGeo, peelGeo, pomegranateGeo, pomHalfGeo, sliceGeo, strawberryGeo } from './geometry'
import { citrusFace } from './label'
import { CROWN, juiceMaterial, RIBBON } from './shaders'
import { L, S } from './state'
import { now } from './World'

/* ---------------------------------------------------------------- fruit */

type Slot = { a: number; r: number; y: number; size: number; delay: number; speed: number; ax: number; ay: number; az: number; nudge: Vector3 }

/**
 * Where each piece floats. Golden-angle spacing keeps clusters from forming, and a gap is left
 * directly in front of the product so fruit frames the label and never covers it.
 */
function slots(count: number, size: [number, number], radius: [number, number], height: number, seed: number): Slot[] {
  let s = seed
  const rand = () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
  return Array.from({ length: count }, (_, i) => ({
    a: i * 2.39996 + rand() * 0.5 + seed,
    r: mix(radius[0], radius[1], rand()),
    y: ((i + 0.5) / count - 0.5) * height * 2 + (rand() - 0.5),
    size: mix(size[0], size[1], rand() ** 1.6),
    delay: rand() * 0.5,
    speed: 0.5 + rand() * 0.8,
    ax: rand() * 6, ay: rand() * 6, az: rand() * 6,
    nudge: new Vector3(),
  })).sort(() => rand() - 0.5)
}

/** Albedo scale for juicy things: keeps saturated reds and oranges from bleaching under the softboxes. */
const DEPTH = 0.5

const dummy = new Object3D()
const ndc = new Vector3()
const world = new Vector3()
const away = new Vector3()
const ray = new Vector3()

function Swarm({ flavour, geometry, material, items, orbit = 1, face = false }: {
  flavour: number; geometry: BufferGeometry; material: Material | Material[]; items: Slot[]; orbit?: number; face?: boolean
}) {
  const ref = useRef<InstancedMesh>(null!)
  useFrame(({ camera, clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    // After the bottles, fruit belongs to whichever flavour is selected.
    const phase = S.t > 90 ? S.range * L.weights[flavour] : flavour === 0 ? S.fruit[0] * mix(0.2, 1, L.intro) : S.fruit[flavour]
    const mesh = ref.current
    mesh.visible = phase > 0.002 && phase < 1.998
    if (!mesh.visible) return
    const time = reducedMotion ? 0 : clock.elapsedTime
    const squeeze = L.portrait ? 0.62 : 1
    const burst = L.pop > 0 ? Math.sin(clamp01(L.pop) * Math.PI) * 1.6 : 0
    ray.set(L.sx, L.sy, 0.5).unproject(camera).sub(camera.position).normalize()
    items.forEach((it, i) => {
      const inn = smooth((phase - it.delay) / 0.5)
      const out = smooth((phase - 1 - it.delay) / 0.5)
      const a = it.a + (time * 0.07 * it.speed + S.t * 0.045) * orbit
      const r = it.r * (1 + (1 - inn) * 0.5 + out * 0.5 - L.shake * 0.22) + burst
      world.set(
        Math.cos(a) * r * squeeze,
        it.y + Math.sin(time * 0.6 * it.speed + it.ax) * 0.2 - (1 - inn) * 13 + out * 13,
        Math.sin(a) * r * 0.72 - 0.5,
      )
      // Keep the sight-line to the label clear.
      if (world.z > 1 && Math.abs(world.x) < 2.1 * squeeze) world.x = Math.sign(world.x || 1) * mix(Math.abs(world.x), 2.1 * squeeze, smooth((world.z - 1) / 0.8))
      // Fruit drifts away from the pointer, as if stirred.
      if (!reducedMotion) {
        away.copy(world).sub(camera.position)
        const along = away.dot(ray)
        away.addScaledVector(ray, -along)
        const d = away.length()
        const push = d < 1.7 ? (1.7 - d) * 0.75 : 0
        away.multiplyScalar(push / Math.max(d, 0.001))
        it.nudge.lerp(away, 1 - Math.exp(-4 * dt))
        world.add(it.nudge)
      }
      dummy.position.copy(world)
      const turn = time * 0.25 * it.speed + S.t * 0.07 * it.speed + (1 - inn) * 4 + out * 4
      if (face) dummy.rotation.set(Math.sin(turn + it.ax) * 0.75, Math.sin(turn * 0.8 + it.ay) * 0.95, turn + it.az)
      else dummy.rotation.set(it.ax + turn * 0.7, it.ay + turn, it.az)
      ndc.copy(world).project(camera)
      let keep = 1
      if (L.portrait) {
        const c = Math.max(S.clearL, S.clearR)
        keep -= c * smooth((-0.15 - ndc.y) / 0.2)
      } else {
        const band = smooth((0.78 - Math.abs(ndc.y)) / 0.2)
        keep -= band * Math.max(S.clearL * smooth((0.12 - ndc.x) / 0.2), S.clearR * smooth((ndc.x + 0.12) / 0.2))
      }
      // Around a headline, fruit stays small enough to leave the words readable.
      keep *= 1 - 0.5 * L.reading * smooth((0.62 - Math.abs(ndc.y)) / 0.25)
      // The picker and the shake button need a clean floor too.
      keep *= 1 - smooth((ndc.y + it.size * 0.28 - 0.74) / 0.14) * smooth((1.05 - ndc.y) / 0.1)
      if (S.t < 9) keep *= 1 - smooth((-0.52 - ndc.y) / 0.12) * smooth((-0.42 - ndc.x) / 0.12)
      keep *= 1 - S.range * smooth((-0.5 - ndc.y) / 0.15) * smooth((0.75 - Math.abs(ndc.x)) / 0.15)
      dummy.scale.setScalar(it.size * Math.max(0.0001, keep) * (L.portrait ? 0.78 : 1))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, items.length]} material={material} frustumCulled={false} castShadow={Q.shadows} visible={false} />
  )
}

const n = (x: number) => Math.max(1, Math.round(x * Q.fruit))
/** Without the clear-coat layer, a higher index of refraction keeps the gloss. */
const plain = Q.coat ? {} : { clearcoat: 0, ior: 1.75, roughness: 0.26 }
const glossy = (over: MeshPhysicalMaterialParameters) =>
  new MeshPhysicalMaterial({ vertexColors: true, color: new Color().setScalar(DEPTH), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.16, envMapIntensity: 1, ...over, ...plain })

export function Fruit() {
  const kit = useMemo(() => {
    const face = citrusFace(Q.glass ? 2048 : 1024)
    const rind = new MeshPhysicalMaterial({ color: new Color('#FF7300').multiplyScalar(0.8), roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3, ...plain })
    const cut = new MeshPhysicalMaterial({
      map: face, color: new Color().setScalar(0.62), emissiveMap: face, emissive: '#ffffff', emissiveIntensity: 0.22, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.8, ...plain,
    })
    return {
      face,
      berry: strawberryGeo(), pom: pomegranateGeo(), half: pomHalfGeo(), aril: arilGeo(), orange: orangeGeo(), slice: sliceGeo(), peel: peelGeo(),
      berryM: glossy({ side: DoubleSide, roughness: 0.34 }),
      pomM: glossy({ color: new Color().setScalar(0.72), side: DoubleSide, roughness: 0.4, clearcoat: 0.6 }),
      arilM: new MeshPhysicalMaterial({ color: new Color('#E8003F').multiplyScalar(DEPTH), emissive: '#B0003A', emissiveIntensity: 0.3, envMapIntensity: 1.2, clearcoat: 1, ...plain, roughness: 0.08 }),
      orangeM: glossy({ color: new Color().setScalar(0.85), roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3 }),
      peelM: glossy({ color: new Color().setScalar(0.85), side: DoubleSide, roughness: 0.48, clearcoat: 0.4 }),
      sliceM: [rind, cut],
      slots: {
        berry: slots(n(15), [0.32, 0.74], [2.6, 4.8], 3.6, 11),
        pom: slots(n(4), [0.62, 1.0], [3.4, 5], 3, 5),
        half: slots(n(4), [0.75, 1.15], [3, 4.6], 2.8, 23),
        aril: slots(n(70), [0.09, 0.22], [1.7, 5], 4, 31),
        orange: slots(n(3), [0.7, 1.1], [3.6, 5], 2.8, 8),
        slice: slots(n(9), [0.5, 0.95], [2.6, 4.6], 3.4, 19),
        peel: slots(n(4), [0.45, 0.7], [2.6, 4], 3, 47),
      },
    }
  }, [])
  useEffect(
    () => () => {
      for (const v of Object.values(kit)) {
        if (Array.isArray(v)) v.forEach((m) => m.dispose())
        else if ('dispose' in v) (v as { dispose(): void }).dispose()
      }
    },
    [kit],
  )
  return (
    <>
      <Swarm flavour={0} geometry={kit.berry} material={kit.berryM} items={kit.slots.berry} />
      <Swarm flavour={1} geometry={kit.pom} material={kit.pomM} items={kit.slots.pom} orbit={-1} />
      <Swarm flavour={1} geometry={kit.half} material={kit.pomM} items={kit.slots.half} orbit={-1} face />
      <Swarm flavour={1} geometry={kit.aril} material={kit.arilM} items={kit.slots.aril} orbit={-1.4} />
      <Swarm flavour={2} geometry={kit.orange} material={kit.orangeM} items={kit.slots.orange} />
      <Swarm flavour={2} geometry={kit.slice} material={kit.sliceM} items={kit.slots.slice} face />
      <Swarm flavour={2} geometry={kit.peel} material={kit.peelM} items={kit.slots.peel} />
      <LensSlice geometry={kit.slice} material={kit.sliceM} />
    </>
  )
}

const offset = new Vector3()

/** One slice crosses right in front of the lens and carries the film from pomegranate to orange. */
function LensSlice({ geometry, material }: { geometry: BufferGeometry; material: Material[] }) {
  const ref = useRef<Group>(null!)
  useFrame(({ camera }) => {
    const on = S.slice > 0.001 && S.slice < 0.999
    ref.current.visible = on
    if (!on) return
    const cam = camera as PerspectiveCamera
    const dist = 3.4
    const vh = 2 * Math.tan((cam.fov * Math.PI) / 360) * dist
    const vw = vh * cam.aspect
    const r = vh * (L.portrait ? 0.46 : 0.62)
    const k = S.slice * 2 - 1
    offset.set(-k * (vw / 2 + r * 1.15), mix(-0.25, 0.3, S.slice) * vh, -dist).applyQuaternion(cam.quaternion)
    ref.current.position.copy(cam.position).add(offset)
    ref.current.quaternion.copy(cam.quaternion)
    ref.current.rotateY(k * 0.85)
    ref.current.rotateX(0.25 * k)
    ref.current.rotateZ(S.slice * 5)
    ref.current.scale.setScalar(r)
  })
  return (
    <group ref={ref} visible={false}>
      <mesh geometry={geometry} material={material} />
    </group>
  )
}

/* --------------------------------------------------------------- liquid */

const SPRAY = /* glsl */ `
  uniform float uGo;
  attribute vec4 aDir;
  vec3 surface(float u, float v){
    float th = u * 6.28318, ph = v * 3.14159;
    vec3 ball = vec3(cos(th) * sin(ph), cos(ph), sin(th) * sin(ph));
    float life = clamp(uGo * (1.0 + aDir.w * 0.35) - aDir.w * 0.12, 0.0, 1.0);
    float size = (0.05 + 0.2 * pow(fract(aDir.w * 7.3), 3.0)) * sin(pow(life, 0.6) * 3.14159);
    vec3 travel = aDir.xyz * (1.0 - pow(1.0 - life, 2.2)) * (3.2 + aDir.w * 4.5);
    travel.y += 3.0 * life - 8.0 * life * life;
    float wob = 1.0 + 0.2 * sin(uTime * 6.0 + aDir.w * 50.0);
    return ball * size * vec3(wob, 2.0 - wob, wob) + travel;
  }
`

export function Liquid() {
  const ribbon = useMemo(() => {
    const u = { uHead: { value: 0 }, uTail: { value: 0 }, uSpin: { value: 0 }, uWild: { value: 0 } }
    const seg = Q.glass ? 340 : 200
    return { u, geo: new PlaneGeometry(1, 1, seg, Q.glass ? 22 : 14), mat: juiceMaterial(RIBBON, u, FrontSide) }
  }, [])
  const crown = useMemo(() => {
    const u = { uGrow: { value: 0 } }
    return { u, geo: new PlaneGeometry(1, 1, Q.glass ? 260 : 150, 28), mat: juiceMaterial(CROWN, u, DoubleSide) }
  }, [])
  const spray = useMemo(() => {
    const u = { uGo: { value: 0 } }
    const count = Q.glass ? 150 : 70
    const geo = new SphereGeometry(1, 14, 10)
    const dir = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996
      const up = Math.random() * 1.1 - 0.15
      dir.set([Math.cos(a), up, Math.sin(a) * 0.8, Math.random()], i * 4)
    }
    return { u, count, geo, dir, mat: juiceMaterial(SPRAY, u, FrontSide) }
  }, [])
  const group = useRef<Group>(null!)
  const ribbonRef = useRef<Object3D>(null!)
  const crownRef = useRef<Object3D>(null!)
  const sprayRef = useRef<InstancedMesh>(null!)

  useEffect(() => {
    const id = new Object3D()
    for (let i = 0; i < spray.count; i++) sprayRef.current.setMatrixAt(i, id.matrix)
    sprayRef.current.instanceMatrix.needsUpdate = true
    return () => [ribbon, crown, spray].forEach((x) => { x.geo.dispose(); x.mat.dispose() })
  }, [ribbon, crown, spray])

  const fizz = useRef(0)
  useFrame((_, dt) => {
    fizz.current = mix(fizz.current, L.hover * 0.5 + L.shake * 1.1, 1 - Math.exp(-3 * dt))
    const r = ribbon.u
    r.uHead.value = S.ribbonHead * Math.min(1, L.intro * 1.1)
    r.uTail.value = S.ribbonTail
    r.uSpin.value = S.ribbonSpin
    r.uWild.value = fizz.current
    ribbonRef.current.visible = r.uHead.value - r.uTail.value > 0.02
    const w = L.portrait ? 0.74 : 1
    // Around a single can it wraps; behind the bottles it becomes a wide garland.
    const garland = S.t > 71
    // On a narrow screen the garland would run straight through the headline.
    if (garland && L.portrait) ribbonRef.current.visible = false
    ribbonRef.current.scale.set(garland ? w * 2 : w, 1, garland ? 0.6 : 1)
    ribbonRef.current.position.z = garland ? -3 : 0

    // Scroll drives the splashes, except at the end, where the visitor does.
    const popping = L.pop > 0 && L.pop < 1
    crown.u.uGrow.value = popping ? smooth(L.pop) : S.t < 8 ? introSplash() : S.crown
    spray.u.uGo.value = popping ? L.pop : S.t < 8 ? introSplash() : S.spray
    crownRef.current.visible = crown.u.uGrow.value > 0.01 && crown.u.uGrow.value < 0.99
    sprayRef.current.visible = spray.u.uGo.value > 0.01 && spray.u.uGo.value < 0.99
    crownRef.current.position.set(0, popping ? 1.9 : -2.9, popping ? 0 : -0.6)
    crownRef.current.scale.setScalar(popping ? 0.62 : 1.15 * w)
    sprayRef.current.position.set(0, popping ? 2.2 : -1.4, 0)
    sprayRef.current.scale.set(w, 1, 1)
    for (const m of [ribbon.mat, crown.mat, spray.mat]) {
      m.color.copy(now.juice).multiplyScalar(DEPTH)
      m.emissive.copy(now.juice)
    }
  })

  return (
    <group ref={group}>
      <mesh ref={ribbonRef as never} geometry={ribbon.geo} material={ribbon.mat} frustumCulled={false} />
      <mesh ref={crownRef as never} geometry={crown.geo} material={crown.mat} frustumCulled={false} />
      <instancedMesh ref={sprayRef} args={[spray.geo, spray.mat, spray.count]} frustumCulled={false}>
        <instancedBufferAttribute attach="geometry-attributes-aDir" args={[spray.dir, 4]} />
      </instancedMesh>
    </group>
  )
}

const introSplash = () => clamp01(L.intro * 1.02)

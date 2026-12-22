import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import {
  Color, DirectionalLight, Fog, Group, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PerspectiveCamera,
  PlaneGeometry, PointLight, ShaderMaterial, Vector2, Vector3, DoubleSide,
} from 'three'
import { blankWorld, LAST_WORLD, readWorld } from '../brand/palette'
import { Q, reducedMotion } from '../lib/quality'
import { clamp01, damp, mix } from '../lib/track'
import { headlineGeo } from './geometry'
import { noiseTexture, backdropFrag, backdropVert, bubbleFrag, bubbleVert, shared, typeFrag, typeVert } from './shaders'
import { HEADLINES, L, S, type HeadlineId } from './state'
import { readCamera, type CamPose } from './timeline'

const worldA = blankWorld()
const worldB = blankWorld()
/** Colours at this instant, for anything in the scene that wants to match. */
export const now = { juice: new Color(), type: new Color(), typeSide: new Color(), base: new Color(), glow: new Color() }

/** Runs first each frame: time, smoothed input, flavour weights, colour. */
export function Conductor() {
  const { size } = useThree()
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    shared.uTime.value += reducedMotion ? dt * 0.15 : dt
    shared.uAspect.value = size.width / size.height
    L.portrait = size.width / size.height < 0.85
    L.sx = damp(L.sx, reducedMotion ? 0 : L.px, 3.2, dt)
    L.sy = damp(L.sy, reducedMotion ? 0 : L.py, 3.2, dt)
    L.carousel = damp(L.carousel, L.carouselTarget, 4.2, dt)
    for (let i = 0; i < 3; i++) {
      L.weights[i] = damp(L.weights[i], L.flavour === i ? 1 : 0, 4, dt)
      L.drag[i] += L.spin[i] * dt
      if (!L.dragging) L.spin[i] = damp(L.spin[i], 0, 1.6, dt)
    }
    const k = Math.floor(Math.min(S.pal, LAST_WORLD - 1e-4))
    const f = S.pal - k
    readWorld(k, L.weights, worldA)
    readWorld(k + 1, L.weights, worldB)
    now.juice.lerpColors(worldA.juice, worldB.juice, f)
    now.base.lerpColors(worldA.field[0], worldB.field[0], f)
    now.glow.lerpColors(worldA.field[3], worldB.field[3], f)
    now.type.copy(f < 0.5 ? worldA.type : worldB.type)
    now.typeSide.copy(f < 0.5 ? worldA.typeSide : worldB.typeSide)
    L.reading = 0
    for (const id of Object.keys(S.type) as HeadlineId[]) L.reading = Math.max(L.reading, 1 - Math.abs(S.type[id].show - 1))
  }, -10)
  return null
}

const pose = {} as CamPose
const look = new Vector3()

export function CameraRig() {
  useFrame(({ camera, clock }) => {
    const cam = camera as PerspectiveCamera
    readCamera(S.t, pose)
    const breathe = reducedMotion ? 0 : clock.elapsedTime
    const reach = 0.55
    // The intro starts tight on the can and eases out to the first frame.
    const near = (1 - L.intro) * -4.2
    cam.position.set(
      pose.x + L.sx * reach + Math.sin(breathe * 0.23) * 0.07,
      pose.y + L.sy * reach * 0.6 + Math.sin(breathe * 0.31 + 1) * 0.06,
      pose.z + near,
    )
    cam.up.set(Math.sin(pose.roll), Math.cos(pose.roll), 0)
    cam.lookAt(look.set(pose.tx, pose.ty, pose.tz))
    const kick = L.pop > 0 && L.pop < 1 ? Math.sin(L.pop * Math.PI) * 5 : 0
    const fov = pose.fov - L.shake * 3.5 + kick
    if (Math.abs(cam.fov - fov) > 0.001) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    cam.updateMatrixWorld()
  }, -5)
  return null
}

export function Backdrop() {
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: backdropVert, fragmentShader: backdropFrag, depthTest: false, depthWrite: false,
        uniforms: {
          uTime: shared.uTime, uAspect: shared.uAspect, uNoise: { value: noiseTexture() }, uBurst: { value: 0 }, uLight: { value: 1 },
          uOrigin: { value: new Vector2() }, uDrift: { value: new Vector2() },
          uA: { value: worldA.field }, uB: { value: worldB.field },
        },
      }),
    [],
  )
  useEffect(() => () => { mat.uniforms.uNoise.value.dispose(); mat.dispose() }, [mat])
  useFrame(({ scene }) => {
    const u = mat.uniforms
    u.uBurst.value = S.pal - Math.floor(Math.min(S.pal, LAST_WORLD - 1e-4))
    u.uLight.value = S.light
    u.uOrigin.value.set(S.burstX, S.burstY)
    // Background forms slide past with the camera, which is what makes it feel like travel.
    u.uDrift.value.set(S.t * 0.035 + L.sx * 0.06, -S.t * 0.075 + L.sy * 0.05)
    ;(scene.fog as Fog | null)?.color.copy(now.base)
  })
  return (
    <mesh material={mat} frustumCulled={false} renderOrder={-1000}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}

export function Lights() {
  const rimL = useRef<PointLight>(null!)
  const rimR = useRef<PointLight>(null!)
  const key = useRef<DirectionalLight>(null!)
  const sky = useRef<HemisphereLight>(null!)
  useFrame(({ scene, clock }) => {
    const t = reducedMotion ? 0 : clock.elapsedTime
    rimL.current.color.copy(now.glow)
    rimR.current.color.copy(now.type)
    rimL.current.position.set(-5 + Math.sin(t * 0.4) * 1.4, 2.5 + Math.cos(t * 0.3), -2.5)
    rimR.current.position.set(5 + Math.cos(t * 0.35) * 1.4, -1.5 + Math.sin(t * 0.45), -2)
    sky.current.color.copy(now.glow)
    sky.current.groundColor.copy(now.base)
    key.current.intensity = 1.7 * mix(0.8, 1, S.light)
    // Softboxes sweep slowly with the story so highlights slide along the aluminium.
    scene.environmentRotation.y = S.t * 0.05 + L.sx * 0.35 + Math.sin(t * 0.15) * 0.12
  })
  return (
    <>
      <fog attach="fog" args={['#FF2994', 15, 34]} />
      <hemisphereLight ref={sky} intensity={0.4} />
      <directionalLight
        ref={key} position={[4.5, 7, 8]} castShadow={Q.shadows} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-radius={5}
      >
        <orthographicCamera attach="shadow-camera" args={[-6, 6, 6, -6, 1, 24]} />
      </directionalLight>
      <pointLight ref={rimL} intensity={45} distance={18} />
      <pointLight ref={rimR} intensity={30} distance={18} />
      <Environment resolution={Q.glass ? 512 : 256} frames={1}>
        <color attach="background" args={['#a5a3ad']} />
        <Lightformer form="rect" intensity={6} position={[-5, 1, 4]} rotation-y={Math.PI / 2.6} scale={[1.6, 9, 1]} />
        <Lightformer form="rect" intensity={3.4} position={[5.5, 0, 3]} rotation-y={-Math.PI / 2.4} scale={[3, 8, 1]} />
        <Lightformer form="rect" intensity={2.6} position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[8, 5, 1]} />
        <Lightformer form="rect" intensity={2} position={[0, 1, -7]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#ffd9f0" position={[0, -6, 0]} rotation-x={-Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer form="rect" intensity={0} color="#000" position={[1.2, 0, 7]} scale={[1.2, 9, 1]} />
      </Environment>
    </>
  )
}

const local = new Vector3()
const home = blankWorld()
/** The world each headline belongs to. It keeps those colours however the visitor arrives, even if the world turns behind it. */
const HOME: Record<HeadlineId, number> = { hero: 0, average: 0, unexpected: 1, toomuch: 2, never: 2, attitude: 3, kinds: 5, world: LAST_WORLD }

function Headline({ id }: { id: HeadlineId }) {
  const group = useRef<Group>(null!)
  const mesh = useRef<Mesh>(null!)
  const built = useMemo(() => ({ wide: headlineGeo(HEADLINES[id].wide), tall: headlineGeo(HEADLINES[id].tall) }), [id])
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: typeVert, fragmentShader: typeFrag, side: DoubleSide,
        uniforms: {
          uTime: shared.uTime, uPress: { value: 0 }, uShow: { value: 0 }, uStretch: { value: 0.75 }, uHeat: { value: reducedMotion ? 0 : 1 },
          uFace: { value: new Color() }, uEdge: { value: new Color() },
        },
      }),
    [],
  )
  useEffect(
    () => () => {
      built.wide.geometry.dispose()
      built.tall.geometry.dispose()
      mat.dispose()
    },
    [built, mat],
  )
  useFrame(({ camera }) => {
    const s = S.type[id]
    const on = s.show > 0.001 && s.show < 1.999
    group.current.visible = on
    if (!on) return
    const cam = camera as PerspectiveCamera
    const g = L.portrait ? built.tall : built.wide
    if (mesh.current.geometry !== g.geometry) mesh.current.geometry = g.geometry
    // Type lives in camera space at a fixed depth, so products and fruit pass on either side of it.
    // On portrait screens the words sit above the product instead of behind it.
    const y = L.portrait && id !== 'never' ? 0.53 : s.y
    const dist = Math.max(2.5, cam.position.length() + s.z)
    const vh = 2 * Math.tan((cam.fov * Math.PI) / 360) * dist
    const vw = vh * cam.aspect
    const w = Math.min(vw * s.w, (vh * (L.portrait ? Math.min(s.h, 0.34) : s.h)) / g.height)
    group.current.quaternion.copy(cam.quaternion)
    group.current.position.copy(cam.position).add(local.set((s.x * vw) / 2, (y * vh) / 2, -dist).applyQuaternion(cam.quaternion))
    mesh.current.scale.setScalar(w)
    mesh.current.rotation.set(-L.sy * 0.12, s.ry + L.sx * 0.16, s.rz)
    const u = mat.uniforms
    let press = s.press
    if (id === 'hero') press *= L.intro
    if (id === 'world') press = mix(press, 0, L.shake) + (L.pop > 0 ? Math.sin(clamp01(L.pop * 3) * Math.PI) * 0.16 : 0)
    u.uPress.value = press
    u.uShow.value = id === 'hero' && s.show <= 1 ? Math.min(1, L.intro * 1.4) : s.show
    readWorld(HOME[id], L.weights, home)
    u.uFace.value.copy(home.type)
    u.uEdge.value.copy(home.typeSide)
  }, -1)
  return (
    <group ref={group} visible={false}>
      <mesh ref={mesh} material={mat} geometry={built.wide.geometry} frustumCulled={false} />
    </group>
  )
}

export const Headlines = () => (
  <>
    {(Object.keys(HEADLINES) as HeadlineId[]).map((id) => (
      <Headline key={id} id={id} />
    ))}
  </>
)

export function Bubbles() {
  const { geo, mat } = useMemo(() => {
    const geo = new InstancedBufferGeometry()
    const quad = new PlaneGeometry(1, 1)
    geo.index = quad.index
    geo.setAttribute('position', quad.attributes.position)
    const seeds = new Float32Array(Q.bubbles * 4).map(() => Math.random())
    geo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4))
    geo.instanceCount = Q.bubbles
    const mat = new ShaderMaterial({
      vertexShader: bubbleVert, fragmentShader: bubbleFrag, transparent: true, depthWrite: false,
      uniforms: { uTime: shared.uTime, uRise: { value: 0 }, uFizz: { value: 0 }, uTint: { value: now.glow } },
    })
    return { geo, mat }
  }, [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  const rise = useRef(0)
  useFrame((_, dt) => {
    rise.current += (L.shake * 5 + (L.pop > 0 && L.pop < 1 ? (1 - L.pop) * 9 : 0)) * dt
    mat.uniforms.uRise.value = S.t * 0.42 + rise.current
    mat.uniforms.uFizz.value = L.shake
  })
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />
}

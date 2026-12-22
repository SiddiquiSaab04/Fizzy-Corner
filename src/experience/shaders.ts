import { DataTexture, DataUtils, HalfFloatType, LinearFilter, MeshPhysicalMaterial, RepeatWrapping, RGBAFormat, type IUniform, type Side } from 'three'
import { Q } from '../lib/quality'

/** Uniforms shared by reference across every custom shader, ticked once per frame. */
export const shared = {
  uTime: { value: 0 } as IUniform<number>,
  uAspect: { value: 1 } as IUniform<number>,
}

export const NOISE = /* glsl */ `
  vec3 hash3(vec3 p){
    p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6)));
    return -1.0 + 2.0*fract(sin(p)*43758.5453123);
  }
  float gnoise(vec3 p){
    vec3 i = floor(p), f = fract(p), u = f*f*(3.0-2.0*f);
    return mix(mix(mix(dot(hash3(i),f), dot(hash3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),
                   mix(dot(hash3(i+vec3(0,1,0)),f-vec3(0,1,0)), dot(hash3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
               mix(mix(dot(hash3(i+vec3(0,0,1)),f-vec3(0,0,1)), dot(hash3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),
                   mix(dot(hash3(i+vec3(0,1,1)),f-vec3(0,1,1)), dot(hash3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);
  }
`

/** Tiling gradient noise baked once. Sampling it costs a fraction of evaluating noise per pixel. */
export function noiseTexture() {
  const N = 256, CELLS = 8
  const data = new Uint16Array(N * N * 4)
  for (let ch = 0; ch < 2; ch++) {
    const ang = Array.from({ length: CELLS * CELLS }, (_, i) => { const s = Math.sin((i + 1) * (ch ? 91.7 : 57.3)) * 43758.5; return (s - Math.floor(s)) * 6.2832 })
    const dot = (cx: number, cy: number, fx: number, fy: number) => { const a = ang[(cy % CELLS) * CELLS + (cx % CELLS)]; return Math.cos(a) * fx + Math.sin(a) * fy }
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const px = (x / N) * CELLS, py = (y / N) * CELLS
        const i = Math.floor(px), j = Math.floor(py), fx = px - i, fy = py - j
        const u = fx ** 3 * (fx * (fx * 6 - 15) + 10), v = fy ** 3 * (fy * (fy * 6 - 15) + 10)
        const a = dot(i, j, fx, fy) * (1 - u) + dot(i + 1, j, fx - 1, fy) * u
        const b = dot(i, j + 1, fx, fy - 1) * (1 - u) + dot(i + 1, j + 1, fx - 1, fy - 1) * u
        data[(y * N + x) * 4 + ch] = DataUtils.toHalfFloat(a * (1 - v) + b * v)
      }
  }
  const t = new DataTexture(data, N, N, RGBAFormat, HalfFloatType)
  t.wrapS = t.wrapT = RepeatWrapping
  t.minFilter = t.magFilter = LinearFilter
  t.needsUpdate = true
  return t
}

/* ------------------------------------------------------------- backdrop */

export const backdropVert = /* glsl */ `
  varying vec2 vP;
  uniform float uAspect;
  void main(){
    vP = position.xy * vec2(uAspect, 1.0);
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`

/**
 * Two worlds of colour at once. The next one bursts outward from behind the product with a
 * ragged liquid edge, so a flavour change is something that happens in the scene.
 */
export const backdropFrag = /* glsl */ `
  varying vec2 vP;
  uniform float uTime, uBurst, uAspect, uLight;
  uniform vec2 uOrigin, uDrift;
  uniform vec3 uA[4];
  uniform vec3 uB[4];
  uniform sampler2D uNoise;
  vec2 nz(vec2 p){ return texture2D(uNoise, p * 0.125).rg; }
  vec3 world(vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec2 p, float n1, float n2){
    vec3 col = mix(c0, c1, smoothstep(-0.25, 0.3, n1));
    float form = smoothstep(0.075, 0.115, n2);
    col = mix(col, c2, form);
    col = mix(col, c1, smoothstep(0.2, 0.235, n2) * 0.7);
    float glow = exp(-dot(p, p) * 1.1);
    return mix(col, c3, glow * 0.62 * uLight);
  }
  void main(){
    vec2 p = vP;
    vec2 q = p * 0.62 + uDrift;
    float t = uTime * 0.05;
    vec2 warp = nz(q + vec2(t, -t * 0.7)) + nz(q * 0.8 - vec2(t * 0.6, t) + 3.3);
    float n1 = nz(q * 0.9 + warp * 1.1 + t * 0.5).r;
    float n2 = nz(q * 0.7 + warp * 1.0 + 9.0 - t * 0.4).g;
    vec3 a = world(uA[0], uA[1], uA[2], uA[3], p, n1, n2);
    vec3 col = a;
    if (uBurst > 0.0005) {
      vec3 b = world(uB[0], uB[1], uB[2], uB[3], p, n1, n2);
      vec2 d = p - uOrigin;
      float r = length(d);
      vec2 dir = d / max(r, 1e-4);
      float ragged = nz(dir * 1.3 + uBurst * 0.9).r * 0.4 + nz(p * 1.15 - uBurst * 1.1).g * 0.62;
      float reach = uBurst * (2.6 + length(vec2(uAspect, 1.0)));
      float edge = reach * (0.72 + ragged * (1.0 - uBurst * 0.55) * smoothstep(0.3, 2.0, reach)) - 0.3;
      float soft = 0.012 + uBurst * uBurst * 0.3;
      float m = smoothstep(soft, -soft, r - edge);
      float lip = exp(-pow((r - edge) / (0.05 + soft * 0.45), 2.0)) * (1.0 - uBurst) * smoothstep(0.0, 0.08, uBurst);
      col = mix(a, b, m);
      col = mix(col, uB[3], lip * 0.55);
    }
    // Lens falloff, then a breath of grain so the gradients never band.
    col *= 1.0 - 0.13 * smoothstep(0.5, 2.3, length(p));
    col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + fract(uTime)) * 43758.5453) - 0.5) * (0.002 + 0.014 * dot(col, vec3(0.33)));
    gl_FragColor = vec4(max(col, 0.0), 1.0);
    #include <colorspace_fragment>
  }
`

/* ----------------------------------------------------------------- type */

export const typeVert = /* glsl */ `
  attribute vec3 aWide;
  attribute vec4 aInfo; // letter order 0..1, baseline, line height, side wall?
  uniform float uPress, uShow, uTime, uStretch, uHeat;
  varying float vSide, vUp, vDepth;
  void main(){
    float id = aInfo.x;
    float breathe = sin(uTime * 1.3 + id * 9.0) * 0.035 * uHeat;
    float p = clamp(uPress * 1.25 - id * 0.25 * step(uPress, 0.999) , -0.1, 1.2) + breathe;
    p = uPress >= 0.999 ? uPress + breathe : p;
    vec3 pos = mix(position, aWide, p);
    float inn = smoothstep(0.0, 1.0, clamp(uShow * 1.5 - id * 0.5, 0.0, 1.0));
    float outt = smoothstep(0.0, 1.0, clamp((uShow - 1.0) * 1.5 - id * 0.5, 0.0, 1.0));
    float lift = (inn - 1.0 + outt) * aInfo.z * 1.12;
    pos.y += lift;
    // 0 at the baseline, 1 at cap height: the fragment shader masks outside that window.
    vUp = (pos.y - aInfo.y) / aInfo.z;
    vSide = aInfo.w;
    vDepth = position.z;
    pos.y *= 1.0 + (1.0 - clamp(p, 0.0, 1.3)) * uStretch;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`

export const typeFrag = /* glsl */ `
  uniform vec3 uFace, uEdge;
  varying float vSide, vUp, vDepth;
  void main(){
    if (vUp < -0.03 || vUp > 1.05) discard;
    gl_FragColor = vec4(mix(uFace, uEdge, step(0.5, vSide)), 1.0);
    #include <colorspace_fragment>
  }
`

/* -------------------------------------------------------------- bubbles */

export const bubbleVert = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime, uRise, uFizz;
  varying vec2 vUv2;
  varying float vFade;
  void main(){
    float speed = 0.35 + aSeed.w * 0.9;
    float y = mod(aSeed.y * 18.0 + uTime * speed + uRise * (0.6 + aSeed.w), 18.0) - 9.0;
    vec3 c = vec3((aSeed.x - 0.5) * 20.0, y, (aSeed.z - 0.6) * 15.0);
    c.x += sin(uTime * 0.9 + aSeed.w * 40.0 + y) * 0.16;
    float size = mix(0.025, 0.13, pow(aSeed.w, 4.0)) * (1.0 + uFizz * 0.6);
    vec4 mv = modelViewMatrix * vec4(c, 1.0);
    mv.xy += position.xy * size * 2.0;
    vUv2 = position.xy * 2.0;
    vFade = smoothstep(1.2, 3.5, -mv.z) * smoothstep(9.0, 7.5, abs(y));
    gl_Position = projectionMatrix * mv;
  }
`

export const bubbleFrag = /* glsl */ `
  varying vec2 vUv2;
  varying float vFade;
  uniform vec3 uTint;
  void main(){
    float r = length(vUv2);
    if (r > 1.0) discard;
    float rim = smoothstep(0.55, 0.97, r) * smoothstep(1.0, 0.93, r);
    float spark = smoothstep(0.26, 0.1, length(vUv2 - vec2(-0.38, 0.42)));
    float under = smoothstep(0.35, 0.95, r) * smoothstep(0.2, -0.9, vUv2.y) * 0.35;
    float a = (rim * 0.55 + spark * 0.95 + under + 0.05) * vFade;
    gl_FragColor = vec4(mix(uTint, vec3(1.0), clamp(spark + rim * 0.75, 0.0, 1.0)), a);
    #include <colorspace_fragment>
  }
`

/* --------------------------------------------------------------- liquid */

/**
 * Glossy juice: a physical material whose vertices are placed by `surface(u, v)`.
 * Normals come from finite differences of the same function, so highlights stay true
 * however far the liquid stretches.
 */
export function juiceMaterial(surface: string, uniforms: Record<string, IUniform>, side: Side) {
  const m = new MeshPhysicalMaterial({
    color: '#ff1f5a', roughness: 0.07, metalness: 0, clearcoat: Q.coat ? 1 : 0, clearcoatRoughness: 0.03,
    ior: Q.coat ? 1.5 : 1.9, envMapIntensity: 1.2, side, emissive: '#ff1f5a', emissiveIntensity: 0.12,
  })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { uTime: shared.uTime })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\n${NOISE}\n${surface}`)
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 P0 = surface(uv.x, uv.y);
         vec3 Pu = surface(uv.x + 0.0025, uv.y) - P0;
         vec3 Pv = surface(uv.x, uv.y + 0.01) - P0;
         vec3 cr = cross(Pu, Pv);
         vec3 objectNormal = length(cr) > 1e-9 ? normalize(cr) : vec3(0.0, 1.0, 0.0);`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = P0;')
  }
  m.customProgramCacheKey = () => surface
  return m
}

/** The pour: one stream wound around whichever product is on stage. */
export const RIBBON = /* glsl */ `
  uniform float uHead, uTail, uSpin, uWild;
  vec3 spine(float u){
    float a = u * 10.4 + uSpin;
    float y = mix(-4.6, 4.9, u) + sin(a * 0.9 + uTime * 0.5) * 0.22;
    float r = 1.62 + 0.5 * cos(u * 6.2831 - 0.6) + gnoise(vec3(u * 3.0, uTime * 0.22, 1.0)) * (0.5 + uWild);
    return vec3(cos(a) * r, y, sin(a) * r);
  }
  vec3 surface(float u, float v){
    vec3 c = spine(u);
    vec3 t = normalize(spine(u + 0.004) - c);
    vec3 outward = normalize(vec3(c.x, 0.0, c.z));
    vec3 b = normalize(cross(t, outward));
    vec3 n = cross(b, t);
    float body = smoothstep(uTail, uTail + 0.16, u) * (1.0 - smoothstep(uHead - 0.13, uHead, u));
    float girth = sqrt(body) * (0.2 + 0.15 * gnoise(vec3(u * 9.0 - uTime * 0.35, 3.0, uTime * 0.1)) + 0.07 * sin(u * 34.0 - uTime * 1.6));
    float ang = v * 6.28318;
    float ripple = 1.0 + 0.13 * sin(ang * 3.0 + u * 22.0 - uTime * 1.1);
    return c + (b * cos(ang) * 1.55 + n * sin(ang) * 0.72) * max(girth, 0.0) * ripple;
  }
`

/** Crown splash: a sheet thrown up in a ring, breaking into fingers. */
export const CROWN = /* glsl */ `
  uniform float uGrow;
  vec3 surface(float u, float v){
    float a = u * 6.28318;
    vec2 d = vec2(cos(a), sin(a));
    float rise = sin(min(uGrow, 1.0) * 3.14159);
    float spread = 0.55 + uGrow * 2.6;
    float fingers = smoothstep(-0.35, 0.55, gnoise(vec3(d * 4.2, 2.0))) * 0.85
                  + smoothstep(-0.3, 0.6, gnoise(vec3(d * 7.5, 7.0))) * 0.4;
    float h = rise * (1.05 + fingers * 1.35);
    float curl = v * v * (0.55 + fingers * 0.5) * (0.3 + uGrow);
    float r = spread + curl + sin(v * 3.14159) * 0.12;
    float y = h * sin(v * 1.9) - 0.4 * v * uGrow;
    float wob = gnoise(vec3(d * 3.0, v * 2.0 - uTime * 0.7)) * 0.16 * v;
    return vec3(d.x * (r + wob), y, d.y * (r + wob));
  }
`

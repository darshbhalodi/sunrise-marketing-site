/* The process, modelled. One heat travels down a dark melt shop as the page scrolls: a magnet
   lifts scrap into the induction furnace, the bath melts and is tapped into a ladle, the caster
   draws a glowing billet strand and a torch cuts it, the mill rolls it down to bar, the lab
   sparks a sample, and the bars cool on the bed. Heat colour follows the steel's temperature
   and bloom makes the hottest parts glow. Loaded lazily, so only the Process page pays for it.
   `progress` (0 to 1) is the scroll position; f = progress * 7 is "which stage is mid-screen". */
import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import type { MotionValue } from 'motion/react'
import * as THREE from 'three'

type V3 = [number, number, number]
type Props = { progress: MotionValue<number>; still: boolean; low: boolean; active: boolean }

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/* ---------- heat colour: linear RGB, above 1 when hot so bloom catches it ---------- */

const HEAT_STOPS: V3[] = [[0.45, 0.03, 0.01], [1, 0.28, 0.04], [1, 0.62, 0.22], [1, 0.92, 0.78]]
function heat(t: number, out: THREE.Color) {
  const x = clamp01((t - 480) / 1170)
  const k = [smooth(0, 0.35, x), smooth(0.3, 0.65, x), smooth(0.65, 1, x)]
  const c = [...HEAT_STOPS[0]]
  k.forEach((w, i) => { for (let j = 0; j < 3; j++) c[j] = lerp(c[j], HEAT_STOPS[i + 1][j], w) })
  const I = Math.pow(x, 1.7) * 7 + x * 0.8
  return out.setRGB(c[0] * I, c[1] * I, c[2] * I)
}
const HEAT_GLSL = /* glsl */ `
vec3 heatCol(float t) {
  float x = clamp((t - 480.0) / 1170.0, 0.0, 1.0);
  vec3 c = mix(vec3(0.45, 0.03, 0.01), vec3(1.0, 0.28, 0.04), smoothstep(0.0, 0.35, x));
  c = mix(c, vec3(1.0, 0.62, 0.22), smoothstep(0.3, 0.65, x));
  c = mix(c, vec3(1.0, 0.92, 0.78), smoothstep(0.65, 1.0, x));
  return c * (pow(x, 1.7) * 7.0 + x * 0.8);
}`
const NOISE_GLSL = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; } return v; }`

/* ---------- procedural textures ---------- */

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function blotchTex(seed: number, base: string, colors: string[], n: number, r: [number, number], alpha: number, repeat = 1, srgb = true) {
  const s = 512, c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  const rand = rng(seed)
  g.fillStyle = base
  g.fillRect(0, 0, s, s)
  for (let i = 0; i < n; i++) {
    const x = rand() * s, y = rand() * s, rad = r[0] + rand() * (r[1] - r[0])
    g.globalAlpha = alpha * rand()
    g.fillStyle = colors[i % colors.length]
    g.beginPath()
    // ragged blobs read as rust and scale better than soft circles
    for (let a = 0; a < 7; a++) {
      const ang = (a / 7) * Math.PI * 2, rr = rad * (0.55 + rand() * 0.6)
      if (a === 0) g.moveTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr)
      else g.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr)
    }
    g.fill()
  }
  g.globalAlpha = 1
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat, repeat)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function dotTex() {
  const s = 64, c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.35, 'rgba(255,255,255,.55)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, s, s)
  return new THREE.CanvasTexture(c)
}

/** A rough lump of scrap: a jittered, squashed icosahedron with flat facets. */
function chunkGeometry() {
  const g = new THREE.IcosahedronGeometry(0.16, 1)
  const rand = rng(17), pos = g.attributes.position, v = new THREE.Vector3(), seen = new Map<string, number>()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    // corners repeat in the non-indexed geometry: jitter by position so the surface stays closed
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`
    let k = seen.get(key)
    if (k === undefined) { k = 0.6 + rand() * 0.7; seen.set(key, k) }
    v.multiplyScalar(k)
    pos.setXYZ(i, v.x * 1.25, v.y * 0.7, v.z)
  }
  g.computeVertexNormals()
  return g
}

function makeKit() {
  const tex = {
    rust: blotchTex(3, '#3b2b23', ['#8a4a22', '#6b3418', '#2c2826', '#a0612e', '#4a4440', '#1f1b19'], 1400, [2, 18], 0.75),
    scale: blotchTex(7, '#c8c8c8', ['#4a4a4a', '#ffffff', '#7d7d7d', '#2c2c2c'], 1100, [2, 12], 0.6, 1, false),
    steel: blotchTex(11, '#50565a', ['#2e3234', '#686e71', '#3d3a38', '#7a8084'], 900, [2, 16], 0.45),
    concrete: blotchTex(13, '#4c5052', ['#363a3c', '#62676a', '#26292a', '#575148'], 1600, [3, 26], 0.35, 18),
    dot: dotTex(),
  }
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)
  const mat = {
    rust: std({ map: tex.rust, roughness: 0.95, metalness: 0.35 }),
    steel: std({ map: tex.steel, color: '#9aa1a5', roughness: 0.5, metalness: 0.85 }),
    bright: std({ color: '#b4bcc0', roughness: 0.25, metalness: 1 }),
    roll: std({ color: '#dfe5e8', roughness: 0.3, metalness: 0.55, envMapIntensity: 3 }),
    screen: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.55, 0.9), toneMapped: false }),
    paint: std({ color: '#33424c', roughness: 0.65, metalness: 0.35 }),
    grey: std({ color: '#c3c8ca', roughness: 0.45, metalness: 0.2 }),
    glass: std({ color: '#0d1418', roughness: 0.15, metalness: 0.6 }),
    copper: std({ color: '#b87333', roughness: 0.32, metalness: 1 }),
    refractory: std({ color: '#5a524c', roughness: 1, metalness: 0 }),
    yellow: std({ color: '#c49a22', roughness: 0.5, metalness: 0.4 }),
    concrete: std({ map: tex.concrete, color: '#8d9294', roughness: 0.9, metalness: 0.08 }),
    wall: std({ color: '#151a1c', roughness: 1, metalness: 0 }),
    window: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.42, 0.5), fog: true }),
    hot: std({ map: tex.steel, color: '#6d6966', roughness: 0.55, metalness: 0.55, emissive: '#000000', emissiveMap: tex.scale }),
  }
  const geo = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 32),
    pipe: new THREE.CylinderGeometry(0.09, 0.09, 1, 10),
    plate: new THREE.BoxGeometry(1, 0.06, 0.55),
    beam: new THREE.BoxGeometry(1.1, 0.14, 0.14),
    disc: new THREE.CircleGeometry(1, 48),
    chunk: chunkGeometry(),
  }
  return { tex, mat, geo }
}
type Kit = ReturnType<typeof makeKit>

type Ctx = { progress: MotionValue<number>; still: boolean; low: boolean; kit: Kit }
const SceneCtx = createContext<Ctx | null>(null)
const useScene = () => useContext(SceneCtx)!
const useF = () => {
  const { progress } = useScene()
  return () => clamp01(progress.get()) * 7
}

/** A standard steel material whose glow follows tempOf(f). */
function useHot(tempOf: (f: number) => number) {
  const { kit } = useScene()
  const getF = useF()
  const m = useMemo(() => kit.mat.hot.clone(), [kit])
  useEffect(() => () => m.dispose(), [m])
  useFrame(() => { heat(tempOf(getF()), m.emissive) })
  return m
}

/** Molten steel: a flowing bath of white-hot metal with darker crust drifting on it. */
function useMolten(scale: [number, number], flow: [number, number], crust: number) {
  const { still } = useScene()
  const m = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uHeat: { value: 1 }, uCrust: { value: crust },
      uScale: { value: new THREE.Vector2(...scale) }, uFlow: { value: new THREE.Vector2(...flow) },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uHeat, uCrust; uniform vec2 uScale, uFlow; varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        vec2 p = vUv * uScale - uFlow * uTime;
        float n = fbm(p), m = fbm(p * 2.7 + vec2(uTime * 0.07, -uTime * 0.05));
        float crust = smoothstep(0.5, 0.72, n) * uCrust;
        vec3 hot = mix(vec3(1.0, 0.42, 0.07), vec3(1.0, 0.86, 0.58), m) * (2.6 + 2.4 * m);
        vec3 cool = vec3(0.05, 0.018, 0.01) + vec3(0.9, 0.22, 0.03) * (1.0 - smoothstep(0.5, 0.8, n)) * 0.6;
        gl_FragColor = vec4(mix(hot, cool, crust) * uHeat, 1.0);
      }`,
    side: THREE.DoubleSide,
    toneMapped: false,
  }), [scale, flow, crust])
  useEffect(() => () => m.dispose(), [m])
  useFrame((_, dt) => { if (!still) m.uniforms.uTime.value += dt })
  return m
}

/* ---------- particles: sparks fall and bounce, smoke and steam rise ---------- */

type SparkProps = {
  n: number; at: V3; spread: V3; vel: V3; jitter: number; rate: (f: number) => number
  gravity?: number; life?: number; size?: number; color?: V3; soft?: boolean; opacity?: number
}
function Sparks({ n, at, spread, vel, jitter, rate, gravity = -9.8, life = 0.9, size = 0.05, color = [5, 2, 0.5], soft = false, opacity = 1 }: SparkProps) {
  const { kit, still, low } = useScene()
  const getF = useF()
  const count = low ? Math.ceil(n / 2) : n
  const sim = useMemo(() => {
    const pos = new Float32Array(count * 3).fill(-999)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return { g, pos, v: new Float32Array(count * 3), age: new Float32Array(count).fill(99), was: false }
  }, [count])
  const mat = useMemo(() => new THREE.PointsMaterial({
    size, map: kit.tex.dot, color: new THREE.Color(...color), transparent: true, opacity, depthWrite: false,
    blending: soft ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: soft,
  }), [size, kit, color, soft, opacity])
  useEffect(() => () => { sim.g.dispose(); mat.dispose() }, [sim, mat])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), r = still ? 0 : rate(getF())
    const { pos, v, age } = sim
    let alive = 0
    for (let i = 0; i < count; i++) {
      const j = i * 3
      age[i] += dt
      if (age[i] > life) {
        if (r > 0 && Math.random() < r) {
          for (let k = 0; k < 3; k++) {
            pos[j + k] = at[k] + (Math.random() - 0.5) * spread[k]
            v[j + k] = vel[k] + (Math.random() - 0.5) * jitter
          }
          age[i] = Math.random() * life * 0.4
        } else pos[j + 1] = -999
        continue
      }
      alive++
      v[j + 1] += gravity * dt
      if (soft) { v[j] *= 0.99; v[j + 2] *= 0.99 }
      pos[j] += v[j] * dt; pos[j + 1] += v[j + 1] * dt; pos[j + 2] += v[j + 2] * dt
      if (!soft && pos[j + 1] < 0.03) { pos[j + 1] = 0.03; v[j + 1] *= -0.3; v[j] *= 0.6; v[j + 2] *= 0.6 }
    }
    // nothing in flight this frame or last: skip the buffer upload
    if (alive || sim.was) sim.g.attributes.position.needsUpdate = true
    sim.was = alive > 0
  })
  return <points geometry={sim.g} material={mat} frustumCulled={false} />
}

/* ---------- camera: dwell at each station, travel between them ---------- */

const TARGETS: V3[] = [[0.6, 1.5, 0], [12.3, 2.0, 0], [14.5, 1.8, 0], [27.6, 1.7, 0], [42.5, 0.9, 0], [60, 1.15, 0.3], [70, 0.7, -0.6]]
const OFFSETS: V3[] = [[-1.8, 3.0, 8.4], [-1.4, 3.5, 6.8], [0.2, 2.1, 6.6], [-2.8, 1.8, 7.8], [-3.2, 2.3, 6.6], [-1.4, 1.2, 4.2], [-4.6, 4.2, 7.6]]

function CameraRig() {
  const { still } = useScene()
  const getF = useF()
  const look = useRef(new THREE.Vector3(...TARGETS[0]))
  const goal = useMemo(() => new THREE.Vector3(), [])
  const tgt = useMemo(() => new THREE.Vector3(), [])
  useFrame((st, dt) => {
    const s = Math.min(6, Math.max(0, getF() - 0.15))
    const i = Math.min(5, Math.floor(s))
    const tr = smooth(0.55, 1, s - i)
    const A = TARGETS[i], B = TARGETS[i + 1], oa = OFFSETS[i], ob = OFFSETS[i + 1]
    tgt.set(lerp(A[0], B[0], tr), lerp(A[1], B[1], tr), lerp(A[2], B[2], tr))
    const px = still ? 0 : st.pointer.x * 0.35, py = still ? 0 : st.pointer.y * 0.2
    goal.set(tgt.x + lerp(oa[0], ob[0], tr) + px, tgt.y + lerp(oa[1], ob[1], tr) + py, tgt.z + lerp(oa[2], ob[2], tr))
    const k = still ? 1 : 1 - Math.exp(-dt * 3.5)
    st.camera.position.lerp(goal, k)
    look.current.lerp(tgt, k)
    st.camera.lookAt(look.current)
  })
  return null
}

/* ---------- the shop: floor, columns, crane rails, high windows ---------- */

function Shop() {
  const { kit } = useScene()
  const { mat, geo } = kit
  const cols = useMemo(() => Array.from({ length: 16 }, (_, i) => -8 + i * 6.4), [])
  return (
    <group>
      <mesh geometry={geo.box} material={mat.concrete} position={[36, -0.05, -6]} scale={[130, 0.1, 40]} />
      <mesh geometry={geo.box} material={mat.wall} position={[36, 7, -10]} scale={[130, 16, 0.2]} />
      {cols.map((x) => (
        <group key={x}>
          <mesh geometry={geo.box} material={mat.paint} position={[x, 5, -7]} scale={[0.5, 10, 0.5]} />
          <mesh geometry={geo.box} material={mat.window} position={[x + 3.2, 10.4, -9.85]} scale={[3.6, 1.4, 0.05]} />
        </group>
      ))}
      <mesh geometry={geo.box} material={mat.paint} position={[36, 8.8, -6.6]} scale={[130, 0.5, 0.4]} />
      <mesh geometry={geo.box} material={mat.paint} position={[36, 8.8, 4.5]} scale={[130, 0.5, 0.4]} />
    </group>
  )
}

/* ---------- 1. scrap pile and lifting magnet ---------- */

type Piece = { kind: 'plate' | 'beam' | 'pipe' | 'chunk'; p: V3; r: V3; s: number }
function pile(seed: number, n: number, R: number, H: number, at: V3, sMin = 0.22, sMax = 0.55, kinds: Piece['kind'][] = ['plate', 'beam', 'pipe']): Piece[] {
  const rand = rng(seed)
  return Array.from({ length: n }, () => {
    const rr = R * Math.sqrt(rand()), a = rand() * Math.PI * 2
    const y = H * Math.pow(1 - rr / R, 1.4) * (0.55 + 0.45 * rand()) + 0.05
    return {
      kind: kinds[Math.floor(rand() * kinds.length)],
      p: [at[0] + Math.cos(a) * rr, at[1] + y, at[2] + Math.sin(a) * rr * 0.8],
      r: [rand() * Math.PI, rand() * Math.PI, rand() * Math.PI],
      s: sMin + rand() * (sMax - sMin),
    }
  })
}
/** Many copies of one mesh in a single draw call. */
function Instances({ geometry, material, mats }: { geometry: THREE.BufferGeometry; material: THREE.Material; mats: THREE.Matrix4[] }) {
  const ref = useRef<THREE.InstancedMesh>(null!)
  useLayoutEffect(() => {
    mats.forEach((m, i) => ref.current.setMatrixAt(i, m))
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [mats])
  return <instancedMesh ref={ref} args={[geometry, material, mats.length]} />
}
const compose = (p: V3, r: V3, s: V3) =>
  new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s))

function Pieces({ list, material }: { list: Piece[]; material: THREE.Material }) {
  const { kit } = useScene()
  const sets = useMemo(() => (['plate', 'beam', 'pipe', 'chunk'] as const)
    .map((k) => ({ k, mats: list.filter((q) => q.kind === k).map((q) => compose(q.p, q.r, [q.s, q.s, q.s])) }))
    .filter((x) => x.mats.length), [list])
  return <>{sets.map(({ k, mats }) => <Instances key={k} geometry={kit.geo[k]} material={material} mats={mats} />)}</>
}

function ScrapAndMagnet() {
  const { kit } = useScene()
  const getF = useF()
  const heap = useMemo(() => pile(5, 260, 2.6, 1.35, [0, 0, 0]), [])
  const load = useMemo(() => pile(9, 26, 0.55, 0.35, [0, -0.25, 0]), [])
  const mag = useRef<THREE.Group>(null!)
  const cable = useRef<THREE.Mesh>(null!)
  const carry = useRef<THREE.Group>(null!)
  useFrame(() => {
    const f = getF()
    let x = 0, y = 5.2
    if (f < 0.6) y = lerp(5.2, 1.95, smooth(0.3, 0.55, f))
    else if (f < 1.1) { const t = smooth(0.62, 1.1, f); x = lerp(0, 12, smooth(0.25, 1, t)); y = lerp(1.95, 5.3, smooth(0, 0.45, t)) }
    else if (f < 1.3) { x = 12; y = lerp(5.3, 4.4, smooth(1.1, 1.28, f)) }
    else { x = 12; y = lerp(4.4, 8, smooth(1.35, 1.8, f)) }
    mag.current.position.set(x, y, 0)
    cable.current.scale.set(0.035, Math.max(0.01, 11 - y), 0.035)
    cable.current.position.y = (11 - y) / 2 + 0.2
    if (f < 0.6) carry.current.position.set(0, 1.62, 0)
    else if (f < 1.3) carry.current.position.set(x, y - 0.33, 0)
    else {
      const d = smooth(1.3, 1.48, f)
      carry.current.position.set(12, lerp(4.07, 1.6, d * d), 0)
    }
    carry.current.visible = f < 1.48
  })
  return (
    <group>
      <Pieces list={heap} material={kit.mat.rust} />
      <group ref={carry}><Pieces list={load} material={kit.mat.rust} /></group>
      <group ref={mag}>
        <mesh geometry={kit.geo.cyl} material={kit.mat.steel} scale={[0.85, 0.3, 0.85]} />
        <mesh geometry={kit.geo.cyl} material={kit.mat.yellow} position={[0, 0.06, 0]} scale={[0.87, 0.08, 0.87]} />
        <mesh geometry={kit.geo.cyl} material={kit.mat.paint} position={[0, 0.3, 0]} scale={[0.32, 0.3, 0.32]} />
        <mesh ref={cable} geometry={kit.geo.cyl} material={kit.mat.steel} />
      </group>
    </group>
  )
}

/* ---------- 2 and 3. induction furnace, tilting into the ladle ---------- */

const PIVOT: V3 = [13.55, 2.5, 0]
const LADLE_X = 15.95

function Furnace() {
  const { kit } = useScene()
  const getF = useF()
  const tilt = useRef<THREE.Group>(null!)
  const level = useRef<THREE.Group>(null!)
  const bath = useRef<THREE.Mesh>(null!)
  const lump = useRef<THREE.Group>(null!)
  const melt = useMolten([3, 3], [0.05, 0.02], 0.55)
  const lumpMat = useHot((f) => 20 + 1480 * smooth(1.35, 1.85, f))
  const wallMat = useHot((f) => 520 + 300 * smooth(1.4, 1.9, f) * (1 - smooth(3.2, 3.6, f)))
  wallMat.side = THREE.BackSide
  const lumps = useMemo(() => pile(21, 14, 0.75, 0.3, [0, 0, 0], 0.7, 1.4, ['chunk']), [])
  const yokes = useMemo(() => Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2 + 0.2), [])
  useFrame(() => {
    const f = getF()
    const a = -0.95 * smooth(2.12, 2.42, f) * (1 - smooth(2.86, 3.08, f))
    tilt.current.rotation.z = a
    level.current.rotation.z = -a
    const L = 1.0 + 1.25 * smooth(1.35, 1.95, f) - 1.05 * smooth(2.32, 2.86, f)
    bath.current.position.y = L
    const h = smooth(1.32, 1.7, f)
    melt.uniforms.uHeat.value = h
    bath.current.visible = f > 1.3
    const sink = smooth(1.45, 1.95, f)
    lump.current.position.y = lerp(2.05, 1.2, sink)
    lump.current.scale.setScalar(lerp(1, 0.15, sink))
    lump.current.visible = f > 1.42 && f < 1.95
  })
  return (
    <group>
      {/* trunnion frames stay put; the furnace tilts about its pouring lip */}
      {[-1.85, 1.85].map((z) => (
        <mesh key={z} geometry={kit.geo.box} material={kit.mat.paint} position={[PIVOT[0], 1.25, z]} scale={[0.45, 2.5, 0.4]} />
      ))}
      <mesh geometry={kit.geo.cyl} material={kit.mat.steel} position={PIVOT} rotation-x={Math.PI / 2} scale={[0.13, 3.9, 0.13]} />
      <group ref={tilt} position={PIVOT}>
        <group position={[12 - PIVOT[0], -PIVOT[1], 0]}>
          <mesh geometry={kit.geo.cyl} material={kit.mat.steel} position={[0, 0.1, 0]} scale={[1.48, 0.2, 1.48]} />
          <mesh position={[0, 1.27, 0]} material={kit.mat.steel}>
            <cylinderGeometry args={[1.42, 1.42, 2.3, 48, 1, true]} />
          </mesh>
          {[0.55, 0.95, 1.35, 1.75, 2.1].map((y) => (
            <mesh key={y} material={kit.mat.copper} position={[0, y, 0]} rotation-x={Math.PI / 2}>
              <torusGeometry args={[1.45, 0.05, 8, 64]} />
            </mesh>
          ))}
          {yokes.map((a) => (
            <mesh key={a} geometry={kit.geo.box} material={kit.mat.paint} position={[Math.cos(a) * 1.5, 1.25, Math.sin(a) * 1.5]} rotation-y={-a} scale={[0.18, 2.2, 0.26]} />
          ))}
          <mesh material={kit.mat.refractory} position={[0, 2.42, 0]} rotation-x={Math.PI / 2}>
            <torusGeometry args={[1.28, 0.17, 12, 64]} />
          </mesh>
          <mesh material={wallMat} position={[0, 1.32, 0]}>
            <cylinderGeometry args={[1.12, 0.98, 2.2, 48, 1, true]} />
          </mesh>
          <mesh geometry={kit.geo.box} material={kit.mat.refractory} position={[1.4, 2.44, 0]} scale={[0.6, 0.14, 0.42]} />
          <group ref={level}>
            <mesh ref={bath} geometry={kit.geo.disc} material={melt} rotation-x={-Math.PI / 2} scale={1.1} />
          </group>
          <group ref={lump}><Pieces list={lumps} material={lumpMat} /></group>
        </group>
      </group>
    </group>
  )
}

const LADLE_PROFILE = [
  [0, 0], [0.88, 0], [0.96, 0.08], [1.14, 1.72], [1.26, 1.78], [1.26, 1.86], [1.12, 1.84],
].map(([x, y]) => new THREE.Vector2(x, y))

function Ladle({ at, level, hot }: { at: V3; level: (f: number) => number; hot: (f: number) => number }) {
  const { kit } = useScene()
  const getF = useF()
  const surf = useRef<THREE.Mesh>(null!)
  const melt = useMolten([2.5, 2.5], [0.03, 0.06], 0.45)
  useFrame(() => {
    const f = getF(), L = level(f)
    const r = 0.88 + 0.26 * (L / 1.72) - 0.04
    surf.current.position.y = L
    surf.current.scale.set(r, r, 1)
    surf.current.visible = L > 0.05
    melt.uniforms.uHeat.value = hot(f)
  })
  return (
    <group position={at}>
      <mesh material={kit.mat.steel}>
        <latheGeometry args={[LADLE_PROFILE, 48]} />
      </mesh>
      <mesh material={kit.mat.refractory} position={[0, 0.02, 0]}>
        <latheGeometry args={[LADLE_PROFILE.map((p) => new THREE.Vector2(Math.max(0, p.x - 0.12), p.y + 0.06)).slice(0, 5), 48]} />
      </mesh>
      {[0.5, 1.25].map((y) => (
        <mesh key={y} material={kit.mat.steel} position={[0, y, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.95 + 0.19 * (y / 1.72) + 0.05, 0.06, 8, 48]} />
        </mesh>
      ))}
      <mesh geometry={kit.geo.cyl} material={kit.mat.bright} position={[0, 1.3, 0]} rotation-x={Math.PI / 2} scale={[0.13, 2.7, 0.13]} />
      <mesh ref={surf} geometry={kit.geo.disc} material={melt} rotation-x={-Math.PI / 2} />
    </group>
  )
}

function Pour() {
  const getF = useF()
  const stream = useRef<THREE.Mesh>(null!)
  const melt = useMolten([10, 1], [2.4, 0], 0.12)
  const tube = useMemo(() => new THREE.TubeGeometry(
    new THREE.QuadraticBezierCurve3(new THREE.Vector3(13.7, 2.52, 0), new THREE.Vector3(14.9, 2.8, 0), new THREE.Vector3(LADLE_X - 0.2, 1.1, 0)),
    40, 0.085, 10,
  ), [])
  useEffect(() => () => tube.dispose(), [tube])
  useFrame(() => {
    const f = getF(), on = smooth(2.28, 2.36, f) * (1 - smooth(2.8, 2.88, f))
    stream.current.visible = on > 0.02
    stream.current.scale.set(1, 1, 0.4 + 0.6 * on)
    melt.uniforms.uHeat.value = on
  })
  return <mesh ref={stream} geometry={tube} material={melt} />
}

/* ---------- 4. continuous caster: ladle, tundish, mould, curved strand, torch ---------- */

const STRAND = new THREE.CatmullRomCurve3([
  new THREE.Vector3(25, 2.05, 0), new THREE.Vector3(25, 1.5, 0), new THREE.Vector3(25.18, 1.0, 0),
  new THREE.Vector3(25.65, 0.7, 0), new THREE.Vector3(26.4, 0.56, 0), new THREE.Vector3(29, 0.55, 0), new THREE.Vector3(33, 0.55, 0),
], false, 'centripetal')

function strandGeometry() {
  const sh = new THREE.Shape()
  const s = 0.16
  sh.moveTo(-s, -s); sh.lineTo(s, -s); sh.lineTo(s, s); sh.lineTo(-s, s); sh.lineTo(-s, -s)
  const g = new THREE.ExtrudeGeometry(sh, { steps: 180, bevelEnabled: false, extrudePath: STRAND })
  // aU: how far along the strand each vertex sits, 0 at the mould, 1 at the torch
  const pts = STRAND.getSpacedPoints(240), pos = g.attributes.position, u = new Float32Array(pos.count), v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    let best = 0, bd = Infinity
    for (let k = 0; k < pts.length; k++) { const d = pts[k].distanceToSquared(v); if (d < bd) { bd = d; best = k } }
    u[i] = best / (pts.length - 1)
  }
  g.setAttribute('aU', new THREE.BufferAttribute(u, 1))
  return g
}

function useStrandMaterial() {
  const { kit } = useScene()
  return useMemo(() => {
    const m = kit.mat.hot.clone()
    m.emissive.set(1, 1, 1)
    const uniforms = { uT0: { value: 1420 }, uT1: { value: 930 }, uLen: { value: 0.1 } }
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aU;\nvarying float vU;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = aU;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float uT0, uT1, uLen;\nvarying float vU;\n${HEAT_GLSL}`)
        .replace('#include <emissivemap_fragment>', 'if (vU > uLen) discard;\n#include <emissivemap_fragment>\ntotalEmissiveRadiance *= heatCol(mix(uT0, uT1, vU));')
    }
    return { m, uniforms }
  }, [kit])
}

function Caster() {
  const { kit, still } = useScene()
  const getF = useF()
  const geo = useMemo(strandGeometry, [])
  const { m: strandMat, uniforms } = useStrandMaterial()
  const tundish = useMolten([6, 1.6], [0.05, 0.02], 0.5)
  const shroud = useMolten([1, 6], [0, 2.5], 0.1)
  const billetMat = useHot((f) => 930 - 160 * smooth(3.6, 4.8, f))
  const billets = useRef<THREE.Group>(null!)
  const shroudRef = useRef<THREE.Mesh>(null!)
  const rolls = useRef<THREE.Mesh[]>([])
  const rollX = useMemo(() => Array.from({ length: 12 }, (_, i) => 26.6 + i * 0.55), [])
  useEffect(() => () => { geo.dispose(); strandMat.dispose() }, [geo, strandMat])
  useFrame((_, dt) => {
    const f = getF()
    uniforms.uLen.value = 0.1 + 0.9 * smooth(3.05, 3.6, f)
    shroudRef.current.visible = f > 2.95
    billets.current.visible = f > 3.62
    billets.current.position.x = 2.8 * smooth(3.62, 4.35, f)
    if (!still && f > 3 && f < 4.6) rolls.current.forEach((r) => { if (r) r.rotation.y -= dt * 3 })
  })
  return (
    <group>
      {/* turret column and arm holding the ladle over the tundish */}
      <mesh geometry={kit.geo.box} material={kit.mat.paint} position={[23.2, 2.7, -1.6]} scale={[0.6, 5.4, 0.6]} />
      <mesh geometry={kit.geo.box} material={kit.mat.paint} position={[24.1, 4.6, -0.9]} scale={[2.2, 0.35, 0.35]} rotation-y={0.55} />
      <Ladle at={[25, 3.3, 0]} level={() => 1.25} hot={(f) => smooth(2.7, 3.0, f)} />
      <mesh ref={shroudRef} material={shroud} position={[25, 3.08, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.45, 12, 1, true]} />
      </mesh>
      <mesh geometry={kit.geo.box} material={kit.mat.steel} position={[25.3, 2.6, 0]} scale={[2.6, 0.55, 0.85]} />
      <mesh geometry={kit.geo.box} material={tundish} position={[25.3, 2.88, 0]} scale={[2.4, 0.01, 0.65]} />
      <mesh geometry={kit.geo.box} material={kit.mat.copper} position={[25, 2.12, 0]} scale={[0.6, 0.42, 0.6]} />
      <mesh geometry={kit.geo.box} material={kit.mat.paint} position={[25.9, 1.3, -0.75]} scale={[2.2, 2.4, 0.18]} />
      <mesh geometry={geo} material={strandMat} />
      {rollX.map((x, i) => (
        <group key={x} position={[x, 0.31, 0]} rotation-x={Math.PI / 2}>
          <mesh ref={(el) => { if (el) rolls.current[i] = el }} geometry={kit.geo.cyl} material={kit.mat.bright} scale={[0.08, 0.62, 0.08]} />
        </group>
      ))}
      <mesh geometry={kit.geo.box} material={kit.mat.paint} position={[30, 0.15, 0]} scale={[8.2, 0.3, 0.75]} />
      <group ref={billets}>
        {[0, 1].map((k) => (
          <mesh key={k} geometry={kit.geo.box} material={billetMat} position={[34.1 + k * 2.15, 0.55, 0]} scale={[1.95, 0.32, 0.32]} />
        ))}
      </group>
      <Sparks n={180} at={[32.5, 0.62, 0]} spread={[0.05, 0.1, 0.3]} vel={[0.6, 0.8, 0]} jitter={3.2} rate={(f) => (f > 3.5 && f < 3.85 ? 0.9 : 0)} color={[6, 3.2, 1.2]} size={0.04} life={0.7} />
      <Sparks n={50} at={[25.1, 1.6, 0.25]} spread={[0.6, 1.2, 0.4]} vel={[0, 0.7, 0.2]} jitter={0.4} gravity={0.25} life={2.6} size={0.9} color={[0.82, 0.85, 0.88]} soft opacity={0.09} rate={(f) => (f > 3 && f < 4.6 ? 0.4 : 0)} />
    </group>
  )
}

/* ---------- 5. rolling mill: three stands, the bar thinning and speeding up ---------- */

const STANDS = [40, 43, 46]
const SEGS = [
  { x0: 38, x1: 40, s: 0.32, speed: 0.5, t: 1050 },
  { x0: 40, x1: 43, s: 0.24, speed: 0.9, t: 1030 },
  { x0: 43, x1: 46, s: 0.17, speed: 1.8, t: 1000 },
  { x0: 46, x1: 56, s: 0.11, speed: 3.6, t: 970 },
]
const PASS = 0.75

function Mill() {
  const { kit, still } = useScene()
  const getF = useF()
  const segs = useRef<THREE.Mesh[]>([])
  const rolls = useRef<THREE.Mesh[]>([])
  const mats = useMemo(() => SEGS.map((sg) => {
    const m = kit.mat.hot.clone()
    m.emissiveMap = kit.tex.scale.clone()
    m.emissiveMap.repeat.set((sg.x1 - sg.x0) * 0.7, 1)
    m.emissiveMap.needsUpdate = true
    return m
  }), [kit])
  useEffect(() => () => mats.forEach((m) => { m.emissiveMap?.dispose(); m.dispose() }), [mats])
  const head = useRef(38)
  useFrame((_, dt) => {
    const f = getF()
    const h = lerp(38, 56, smooth(4.05, 4.5, f))
    head.current = h
    const moving = !still && f > 4.05 && f < 5.15
    const cool = 220 * smooth(5.0, 5.8, f)
    SEGS.forEach((sg, i) => {
      const seg = segs.current[i], len = Math.min(sg.x1 - sg.x0, Math.max(0, h - sg.x0))
      if (!seg) return
      seg.visible = len > 0.01 && f > 4
      seg.scale.set(Math.max(0.01, len), sg.s, sg.s)
      seg.position.x = sg.x0 + len / 2
      heat(sg.t - cool, mats[i].emissive)
      if (moving && mats[i].emissiveMap) mats[i].emissiveMap.offset.x -= sg.speed * dt * 0.6
    })
    if (moving) rolls.current.forEach((r, i) => { if (r) r.rotation.y += (i % 2 ? -1 : 1) * dt * (2 + Math.floor(i / 2)) })
  })
  return (
    <group>
      {STANDS.map((x, k) => {
        const gap = SEGS[k + 1].s / 2 + 0.5
        return (
          <group key={x}>
            {[-0.95, 0.95].map((z) => (
              <mesh key={z} geometry={kit.geo.box} material={kit.mat.paint} position={[x, 1.35, z]} scale={[0.5, 2.7, 0.32]} />
            ))}
            <mesh geometry={kit.geo.box} material={kit.mat.paint} position={[x, 2.75, 0]} scale={[0.5, 0.32, 2.2]} />
            {[1, -1].map((side, j) => (
              <group key={side} position={[x, PASS + side * gap, 0]} rotation-x={Math.PI / 2}>
                <mesh ref={(el) => { if (el) rolls.current[k * 2 + j] = el }} geometry={kit.geo.cyl} material={kit.mat.roll} scale={[0.5, 1.5, 0.5]} />
              </group>
            ))}
          </group>
        )
      })}
      {SEGS.map((sg, i) => (
        <mesh key={i} ref={(el) => { if (el) segs.current[i] = el }} geometry={kit.geo.box} material={mats[i]} position={[sg.x0, PASS, 0]} visible={false} />
      ))}
      <mesh geometry={kit.geo.box} material={kit.mat.paint} position={[47, 0.25, 0]} scale={[19, 0.5, 0.9]} />
      {STANDS.map((x) => (
        <Sparks key={x} n={60} at={[x - 0.35, PASS, 0]} spread={[0.1, 0.1, 0.2]} vel={[-1.2, 1.6, 0]} jitter={1.6} rate={(f) => (f > 4.1 && f < 5.15 ? 0.35 : 0)} size={0.035} life={0.6} color={[5, 1.8, 0.4]} />
      ))}
    </group>
  )
}

/* ---------- 6. lab: a cut sample and the spectrometer spark stand ---------- */

function Lab() {
  const { kit, still } = useScene()
  const getF = useF()
  const sample = useHot((f) => lerp(420, 40, smooth(5.1, 5.8, f)))
  const flash = useRef<THREE.PointLight>(null!)
  useFrame(() => {
    const f = getF()
    flash.current.intensity = !still && f > 5.2 && f < 5.95 && Math.random() > 0.35 ? 3 + Math.random() * 5 : 0
  })
  return (
    <group>
      <mesh geometry={kit.geo.box} material={kit.mat.steel} position={[60, 0.88, 0.3]} scale={[2.6, 0.06, 1.1]} />
      {[[-1.2, -0.45], [1.2, -0.45], [-1.2, 0.45], [1.2, 0.45]].map(([x, z]) => (
        <mesh key={`${x}${z}`} geometry={kit.geo.box} material={kit.mat.paint} position={[60 + x, 0.43, 0.3 + z]} scale={[0.07, 0.86, 0.07]} />
      ))}
      <mesh geometry={kit.geo.box} material={kit.mat.paint} position={[60, 0.2, 0.3]} scale={[2.4, 0.04, 0.95]} />
      <mesh geometry={kit.geo.box} material={sample} position={[59.4, 0.96, 0.55]} scale={[0.7, 0.11, 0.11]} rotation-y={0.3} />
      <mesh geometry={kit.geo.box} material={kit.mat.grey} position={[60.6, 1.45, 0.2]} scale={[1, 1.1, 0.8]} />
      <mesh geometry={kit.geo.box} material={kit.mat.glass} position={[60.6, 1.55, 0.61]} scale={[0.6, 0.32, 0.02]} />
      <mesh geometry={kit.geo.box} material={kit.mat.screen} position={[60.6, 1.55, 0.625]} scale={[0.52, 0.24, 0.005]} />
      <mesh geometry={kit.geo.box} material={kit.mat.paint} position={[60.6, 0.95, 0.2]} scale={[1.05, 0.08, 0.85]} />
      <mesh geometry={kit.geo.cyl} material={kit.mat.bright} position={[60.35, 2.06, 0.35]} scale={[0.09, 0.14, 0.09]} />
      <pointLight ref={flash} position={[60.35, 2.2, 0.5]} color="#cfe0ff" distance={4} decay={2} intensity={0} />
      <Sparks n={50} at={[60.35, 2.15, 0.35]} spread={[0.04, 0.02, 0.04]} vel={[0, 0.9, 0]} jitter={1.6} rate={(f) => (f > 5.2 && f < 5.95 ? 0.5 : 0)} color={[2.6, 3.4, 6]} size={0.03} life={0.35} gravity={-4} />
    </group>
  )
}

/* ---------- 7. cooling bed and bundles ---------- */

function CoolingBed() {
  const { kit } = useScene()
  const getF = useF()
  const bars = useMemo(() => Array.from({ length: 14 }, () => kit.mat.hot.clone()), [kit])
  useEffect(() => () => bars.forEach((m) => m.dispose()), [bars])
  const rods = useMemo(() => {
    const out: THREE.Matrix4[] = []
    for (let ring = 0; ring < 3; ring++) {
      const n = ring === 0 ? 1 : ring * 6
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2
        out.push(compose([0, Math.sin(a) * ring * 0.115, Math.cos(a) * ring * 0.115], [0, 0, Math.PI / 2], [0.055, 6.5, 0.055]))
      }
    }
    return out
  }, [])
  useFrame(() => {
    const c = smooth(6.0, 6.55, getF())
    bars.forEach((m, k) => heat(Math.max(30, 800 - k * 48 - c * 760), m.emissive))
  })
  return (
    <group>
      {Array.from({ length: 6 }, (_, k) => (
        <mesh key={k} geometry={kit.geo.box} material={kit.mat.paint} position={[66.4 + k * 1.45, 0.3, -0.4]} scale={[0.18, 0.6, 6]} />
      ))}
      {bars.map((m, k) => (
        <mesh key={k} geometry={kit.geo.box} material={m} position={[70, 0.66, 2.2 - k * 0.36]} scale={[8, 0.11, 0.11]} />
      ))}
      {[-4.4, -5.4].map((z, b) => (
        <group key={z} position={[69 + b * 0.6, 0.3, z]}>
          <Instances geometry={kit.geo.cyl} material={kit.mat.steel} mats={rods} />
          {[-2, 0, 2].map((x) => (
            <mesh key={x} material={kit.mat.yellow} position={[x, 0, 0]} rotation-y={Math.PI / 2}>
              <torusGeometry args={[0.29, 0.015, 6, 24]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/* ---------- one warm light that travels with the camera, standing in for a light per station ---------- */

const HEAT_LIGHTS: { at: V3; on: (f: number) => number; d: number }[] = [
  { at: [12, 3.6, 0.8], on: () => 0, d: 11 },
  { at: [12, 3.6, 0.8], on: (f) => 26 * smooth(1.32, 1.7, f), d: 11 },
  { at: [12, 3.6, 0.8], on: (f) => 26 * (1 - 0.6 * smooth(3.2, 3.6, f)), d: 11 },
  { at: [26.2, 1.6, 1.4], on: () => 16, d: 9 },
  { at: [43, 1.6, 1.4], on: () => 14, d: 10 },
  { at: [60, 2, 1.2], on: () => 0, d: 6 },
  { at: [69, 1.6, 1.6], on: () => 8, d: 9 },
]
function HeatLight() {
  const getF = useF()
  const light = useRef<THREE.PointLight>(null!)
  useFrame(() => {
    const f = getF(), s = Math.min(6, Math.max(0, f - 0.15)), i = Math.min(5, Math.floor(s)), tr = smooth(0.55, 1, s - i)
    const A = HEAT_LIGHTS[i], B = HEAT_LIGHTS[i + 1], l = light.current
    l.position.set(lerp(A.at[0], B.at[0], tr), lerp(A.at[1], B.at[1], tr), lerp(A.at[2], B.at[2], tr))
    l.intensity = lerp(A.on(f), B.on(f), tr)
    l.distance = lerp(A.d, B.d, tr)
  })
  return <pointLight ref={light} color="#ff8022" decay={2} intensity={0} />
}

/** Compile every shader and upload every texture up front, so nothing stalls mid-scroll. */
function Warmup() {
  const { gl, scene, camera } = useThree()
  const { kit } = useScene()
  useEffect(() => {
    Object.values(kit.tex).forEach((t) => gl.initTexture(t))
    const hidden: THREE.Object3D[] = []
    scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true } })
    gl.compile(scene, camera)
    hidden.forEach((o) => { o.visible = false })
  }, [gl, scene, camera, kit])
  return null
}

/* ---------- the scene ---------- */

function Scene({ progress, still, low }: Omit<Props, 'active'>) {
  const kit = useMemo(makeKit, [])
  useEffect(() => () => {
    Object.values(kit.tex).forEach((t) => t.dispose())
    Object.values(kit.mat).forEach((m) => m.dispose())
    Object.values(kit.geo).forEach((g) => g.dispose())
  }, [kit])
  const ctx = useMemo(() => ({ progress, still, low, kit }), [progress, still, low, kit])
  return (
    <SceneCtx.Provider value={ctx}>
      <color attach="background" args={['#0c1012']} />
      <fog attach="fog" args={['#0c1012', 12, 40]} />
      <hemisphereLight args={['#8d9aa6', '#2a1e16', 0.9]} />
      <directionalLight position={[10, 12, 6]} intensity={1.6} color="#c9d6e0" />
      <directionalLight position={[-8, 5, 9]} intensity={0.5} color="#ffb070" />
      <Environment resolution={128} frames={1} environmentIntensity={1.8}>
        <Lightformer form="rect" intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[14, 2.4, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[0, 2.2, 7]} scale={[14, 1.2, 1]} />
        <Lightformer form="ring" color="#F59612" intensity={1.4} position={[-6, 1.4, 3]} rotation-y={Math.PI / 2.4} scale={2.2} />
      </Environment>
      <CameraRig />
      <HeatLight />
      <Shop />
      <ScrapAndMagnet />
      <Furnace />
      <Ladle at={[LADLE_X, 0.25, 0]} level={(f) => (f < 2.3 ? 0 : 0.15 + 1.3 * smooth(2.3, 2.86, f))} hot={(f) => smooth(2.28, 2.45, f)} />
      <mesh geometry={kit.geo.box} material={kit.mat.paint} position={[LADLE_X, 0.12, 0]} scale={[1.9, 0.25, 1.9]} />
      <Pour />
      <Sparks n={220} at={[12, 2.3, 0]} spread={[1.4, 0.1, 1.4]} vel={[0, 3.8, 0]} jitter={2.6} rate={(f) => (f > 1.4 && f < 2.15 ? 0.5 : 0)} />
      <Sparks n={160} at={[LADLE_X, 1.9, 0]} spread={[1.2, 0.1, 1.2]} vel={[0, 3.4, 0]} jitter={3} rate={(f) => smooth(2.3, 2.36, f) * (1 - smooth(2.8, 2.88, f)) * 0.9 + (f > 2.88 && f < 3.4 ? 0.25 : 0)} />
      <Sparks n={40} at={[12, 2.8, 0]} spread={[1.6, 0.4, 1.4]} vel={[0, 0.9, 0]} jitter={0.4} gravity={0.2} life={3} size={1.6} color={[0.3, 0.29, 0.28]} soft opacity={0.12} rate={(f) => (f > 1.4 && f < 3.2 ? 0.25 : 0)} />
      <Caster />
      <Mill />
      <Lab />
      <CoolingBed />
      <Warmup />
      <EffectComposer multisampling={low ? 0 : 2}>
        <Bloom intensity={1.25} luminanceThreshold={1} luminanceSmoothing={0.3} mipmapBlur />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.3} darkness={0.7} />
        <Noise opacity={0.035} premultiply />
      </EffectComposer>
    </SceneCtx.Provider>
  )
}

// memo: the page re-renders on every readout change; the canvas does not need to
export default memo(function ForgeRun({ progress, still, low, active }: Props) {
  const p0 = TARGETS[0], o0 = OFFSETS[0]
  const top = low ? 1.25 : 1.5
  const [dpr, setDpr] = useState(top)
  return (
    <div className="forge" aria-hidden="true">
      <Canvas
        frameloop={active ? 'always' : 'never'}
        dpr={dpr}
        camera={{ position: [p0[0] + o0[0], p0[1] + o0[1], p0[2] + o0[2]], fov: 40, near: 0.1, far: 120 }}
        gl={{ antialias: false, stencil: false, powerPreference: 'high-performance' }}
      >
        {/* drop to 1x when the frame rate sags, back up when it recovers */}
        <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(top)} flipflops={3} onFallback={() => setDpr(1)} />
        <Scene progress={progress} still={still} low={low} />
      </Canvas>
    </div>
  )
})

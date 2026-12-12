/* The product stage: a cut length of the real section on a reflective mill floor, lit like
   a studio. Drag to turn it, jump between the four views from the reference photos, read
   the chosen size off the cut face, and hold the heat button to bring the end up to rolling
   heat (sparks included). Loaded lazily, so only product pages pay for three.js.
   The pill toolbar follows the floating controls in 21st.dev's Image Viewer
   (https://21st.dev/@goosen-x/components/gooseui-image-viewer). */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CameraControls, Environment, Html, Lightformer, Line, MeshReflectorMaterial, useTexture } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import type { ShapeId } from '@/data/site'
import { fmtTemp, tempColor } from '@/lib/heat'
import { barGeometry, section, type Section } from './sections'
import { surfaces, textureUrls } from './textures'
import { heatMaterial, makeHeatUniforms, type HeatUniforms } from './heatMaterial'

export type View = 'angle' | 'side' | 'end' | 'top'
const VIEWS: { id: View; label: string }[] = [
  { id: 'angle', label: 'Angle' },
  { id: 'side', label: 'Side' },
  { id: 'end', label: 'End' },
  { id: 'top', label: 'Top' },
]

type Heat = { temp: number; spread: number; holding: boolean }
type Box = { minX: number; maxX: number; minY: number; maxY: number }

const boxOf = (s: Section): Box => {
  const xs = s.pts.map((p) => p[0]), ys = s.pts.map((p) => p[1])
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

function inside(x: number, y: number, pts: [number, number][]) {
  let ins = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins
  }
  return ins
}

/* ---------- the bar ---------- */

function Bar({ shape, sec, u }: { shape: ShapeId; sec: Section; u: HeatUniforms }) {
  const geo = useMemo(() => barGeometry(sec), [sec])
  const tex = useTexture(textureUrls(shape))
  const gl = useThree((st) => st.gl)
  const mats = useMemo(() => {
    const { side, end } = surfaces(tex, Math.min(8, gl.capabilities.getMaxAnisotropy()))
    const bright = sec.finish === 'bright'
    const metal = bright ? 0.9 : sec.finish === 'rolled' ? 0.42 : 0.28
    return [heatMaterial(end, u, metal, bright), heatMaterial(side, u, metal, bright)]
  }, [sec, u, tex, gl])
  useEffect(() => () => {
    geo.dispose()
    mats.forEach((m) => m.dispose())
  }, [geo, mats])
  return <mesh geometry={geo} material={mats} castShadow />
}

/** A soft contact shadow painted once, cheaper than rendering a shadow pass. */
function SoftShadow({ sec, y }: { sec: Section; y: number }) {
  const b = boxOf(sec)
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256; c.height = 128
    const x = c.getContext('2d')!
    x.filter = 'blur(14px)'
    x.fillStyle = 'rgba(0,0,0,.9)'
    x.fillRect(26, 34, 204, 60)
    const t = new THREE.CanvasTexture(c)
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, y + 0.004, 0]}>
      <planeGeometry args={[sec.length * 1.25, (b.maxX - b.minX) * 2.1]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} opacity={0.85} />
    </mesh>
  )
}

/* ---------- sparks off the hot end ---------- */

const N = 420
function Sparks({ sec, heat, group, enabled }: { sec: Section; heat: RefObject<Heat>; group: RefObject<THREE.Group | null>; enabled: boolean }) {
  const pts = useRef<THREE.Points>(null)
  const b = boxOf(sec)
  const floor = b.minY
  const sim = useMemo(() => ({
    pos: new Float32Array(N * 3).fill(-999),
    col: new Float32Array(N * 3),
    vel: new Float32Array(N * 3),
    life: new Float32Array(N),
    max: new Float32Array(N),
    next: 0,
    carry: 0,
  }), [])
  const dot = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d')!
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g; x.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }, [])
  useEffect(() => () => dot.dispose(), [dot])

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05)
    const h = heat.current
    const p = pts.current
    if (!p || !h) return
    const rate = enabled && h.temp > 880 && (h.holding || h.spread >= 1) ? ((h.temp - 880) / 380) * 260 : 0
    sim.carry += rate * dt
    const front = sec.length / 2 + 0.01
    while (sim.carry >= 1) {
      sim.carry -= 1
      const i = sim.next
      sim.next = (sim.next + 1) % N
      let sx = 0, sy = 0
      for (let k = 0; k < 12; k++) {
        sx = b.minX + Math.random() * (b.maxX - b.minX)
        sy = b.minY + Math.random() * (b.maxY - b.minY)
        if (inside(sx, sy, sec.pts)) break
      }
      sim.pos[i * 3] = front + (group.current?.position.x ?? 0)
      sim.pos[i * 3 + 1] = sy
      sim.pos[i * 3 + 2] = -sx
      const sp = 1.4 + Math.random() * 3.2
      sim.vel[i * 3] = sp
      sim.vel[i * 3 + 1] = 0.4 + Math.random() * 2.4
      sim.vel[i * 3 + 2] = (Math.random() - 0.5) * 2.6
      sim.max[i] = sim.life[i] = 0.45 + Math.random() * 0.9
    }
    for (let i = 0; i < N; i++) {
      if (sim.life[i] <= 0) { sim.col[i * 3] = sim.col[i * 3 + 1] = sim.col[i * 3 + 2] = 0; continue }
      sim.life[i] -= dt
      sim.vel[i * 3 + 1] -= 7.5 * dt
      sim.pos[i * 3] += sim.vel[i * 3] * dt
      sim.pos[i * 3 + 1] += sim.vel[i * 3 + 1] * dt
      sim.pos[i * 3 + 2] += sim.vel[i * 3 + 2] * dt
      if (sim.pos[i * 3 + 1] < floor) {
        sim.pos[i * 3 + 1] = floor
        sim.vel[i * 3 + 1] *= -0.32
        sim.vel[i * 3] *= 0.6
        sim.vel[i * 3 + 2] *= 0.6
      }
      const k = Math.max(0, sim.life[i] / sim.max[i])
      // white-yellow when fresh, orange, then dull red as it dies
      sim.col[i * 3] = 3.2 * k + 0.4
      sim.col[i * 3 + 1] = 2.4 * k * k + 0.08 * k
      sim.col[i * 3 + 2] = 1.2 * k * k * k
    }
    const g = p.geometry
    ;(g.attributes.position as THREE.BufferAttribute).needsUpdate = true
    ;(g.attributes.color as THREE.BufferAttribute).needsUpdate = true
  })

  return (
    <points ref={pts} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[sim.pos, 3]} />
        <bufferAttribute attach="attributes-color" args={[sim.col, 3]} />
      </bufferGeometry>
      <pointsMaterial map={dot} size={0.05} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  )
}

/* ---------- dimension lines on the cut face ---------- */

function Dims({ sec, labels, show }: { sec: Section; labels: string[]; show: boolean }) {
  const x = sec.length / 2 + 0.02
  const w = (sx: number, sy: number) => new THREE.Vector3(x, sy, -sx)
  return (
    <group visible={show}>
      {sec.dims.map((d, i) => {
        const off = 0.13, tick = 0.05
        const a = [d.a[0] + d.side[0] * off, d.a[1] + d.side[1] * off] as const
        const b2 = [d.b[0] + d.side[0] * off, d.b[1] + d.side[1] * off] as const
        const mid = [(a[0] + b2[0]) / 2 + d.side[0] * 0.1, (a[1] + b2[1]) / 2 + d.side[1] * 0.1] as const
        const ext = (p: readonly [number, number]) => [
          w(p[0] - d.side[0] * (off - 0.03), p[1] - d.side[1] * (off - 0.03)),
          w(p[0] + d.side[0] * tick, p[1] + d.side[1] * tick),
        ]
        const text = `${d.prefix ?? ''}${labels[d.part] ?? labels[0] ?? ''}${d.suffix ?? ''}`
        return (
          <group key={i}>
            <Line points={[w(a[0], a[1]), w(b2[0], b2[1])]} color="#FFD27A" lineWidth={1.4} transparent opacity={0.95} />
            <Line points={ext(a)} color="#FFD27A" lineWidth={1} transparent opacity={0.6} />
            <Line points={ext(b2)} color="#FFD27A" lineWidth={1} transparent opacity={0.6} />
            {show && (
              <Html position={w(mid[0], mid[1])} center zIndexRange={[12, 0]} className="dim-tag-wrap">
                <span className="dim-tag num">{text}</span>
              </Html>
            )}
          </group>
        )
      })}
    </group>
  )
}

/* ---------- the scene ---------- */

type SceneProps = {
  shape: ShapeId
  sec: Section
  view: View
  viewTick: number
  heat: RefObject<Heat>
  dims: string[]
  showDims: boolean
  reduced: boolean
  onReadout: (t: number) => void
  onInteract: () => void
}

function Scene({ shape, sec, view, viewTick, heat, dims, showDims, reduced, onReadout, onInteract }: SceneProps) {
  const cc = useRef<CameraControls>(null)
  const group = useRef<THREE.Group>(null)
  const { gl, size } = useThree()
  const u = useMemo(() => makeHeatUniforms(sec.length), [sec])
  const b = boxOf(sec)
  const intro = useRef(reduced ? 1 : 0)
  const idle = useRef(0)
  const swayBase = useRef<number | null>(null)
  const lastRead = useRef(0)
  const [front, setFront] = useState(true)
  const [arrived, setArrived] = useState(reduced)
  const mobile = size.width < 600

  useEffect(() => {
    const c = cc.current
    if (!c) return
    c.mouseButtons.wheel = 0
    c.mouseButtons.right = 0
    c.mouseButtons.middle = 0
    c.touches.one = 64 // TOUCH_ROTATE
    c.touches.two = 0
    c.touches.three = 0
    // Let a vertical swipe scroll the page on phones; a sideways drag still turns the bar.
    if (matchMedia('(pointer: coarse)').matches) gl.domElement.style.touchAction = 'pan-y'
  }, [gl])

  // Camera moves for each view. Fit a sphere so it works at any aspect ratio.
  useEffect(() => {
    const c = cc.current
    if (!c) return
    const L = sec.length
    const tall = size.width / size.height < 0.9
    const anim = !reduced && viewTick > 0
    const S = (x: number, y: number, z: number, r: number) => new THREE.Sphere(new THREE.Vector3(x, y, z), r)
    const plan: Record<View, [number, number, THREE.Sphere]> = {
      angle: tall ? [1.02, 1.08, S(L * 0.12, 0, 0, L * 0.44)] : [0.62, 1.12, S(L * 0.06, 0, 0, L * 0.5)],
      side: [0, 1.42, S(0, 0, 0, L * 0.54)],
      end: [Math.PI / 2 - 0.16, 1.36, S(L / 2, 0, 0, 1.25)],
      top: [0.0001, 0.1, S(0, 0, 0, L * 0.54)],
    }
    const [az, pol, sph] = plan[view]
    idle.current = 0
    swayBase.current = null
    c.rotateTo(az, pol, anim)
    c.fitToSphere(sph, anim)
  }, [view, viewTick, sec, reduced, size.width, size.height])

  useFrame((state, raw) => {
    const dt = Math.min(raw, 0.05)
    const h = heat.current
    if (!h) return
    u.uTime.value += dt

    // Arrival: the bar runs in from the left at rolling heat, then cools on the floor.
    if (intro.current < 1 && group.current) {
      intro.current = Math.min(1, intro.current + dt / 1.7)
      const e = 1 - Math.pow(1 - intro.current, 3)
      group.current.position.x = -10 * (1 - e)
      if (intro.current >= 1) setArrived(true)
    }

    if (h.holding) {
      h.temp += (1200 - h.temp) * Math.min(1, dt * 0.9)
      h.spread = Math.min(1, h.spread + dt * 0.26)
    } else {
      h.temp += (20 - h.temp) * Math.min(1, dt * (h.temp > 700 ? 0.42 : 0.3))
    }
    u.uTemp.value = h.temp
    u.uSpread.value = h.spread

    if (state.clock.elapsedTime - lastRead.current > 0.08) {
      lastRead.current = state.clock.elapsedTime
      onReadout(h.temp)
    }

    // Slow turntable when left alone.
    idle.current += dt
    const c = cc.current
    if (!reduced && c && idle.current > 5 && (view === 'angle' || view === 'side')) {
      if (swayBase.current === null) swayBase.current = c.azimuthAngle
      const t = idle.current - 5
      c.rotateAzimuthTo(swayBase.current + Math.sin(t * 0.35) * 0.5 * Math.min(1, t / 3), false)
    } else swayBase.current = null
    // Only label the cut face while you can see it.
    const sees = state.camera.position.x > sec.length * 0.12
    if (sees !== front) setFront(sees)
  })

  return (
    <>
      <color attach="background" args={['#101416']} />
      <fog attach="fog" args={['#101416', 9, 22]} />
      <CameraControls
        ref={cc}
        makeDefault
        minPolarAngle={0.06}
        maxPolarAngle={1.5}
        minDistance={1.2}
        maxDistance={14}
        smoothTime={0.45}
        draggingSmoothTime={0.12}
        onControlStart={() => { idle.current = 0; swayBase.current = null; onInteract() }}
      />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={5} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[14, 2.4, 1]} />
        <Lightformer form="rect" intensity={3} position={[0, 2.2, 7]} scale={[14, 1.2, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[0, 1, -7]} rotation-y={Math.PI} scale={[14, 0.8, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[8, 2, 0]} rotation-y={-Math.PI / 2} scale={[3, 3, 1]} />
        <Lightformer form="ring" color="#F59612" intensity={1.1} position={[-7, 1.4, 3]} rotation-y={Math.PI / 2.4} scale={2.2} />
      </Environment>
      <hemisphereLight args={['#eef2f4', '#2a3034', 0.9]} />
      <directionalLight position={[4, 7, 5]} intensity={2.2} />
      <directionalLight position={[-5, 3, -4]} intensity={0.5} color="#cfd9de" />

      <group ref={group} position={[reduced ? 0 : -10, 0, 0]}>
        <Bar shape={shape} sec={sec} u={u} />
        <SoftShadow sec={sec} y={b.minY} />
        <Dims sec={sec} labels={dims} show={showDims && front && arrived} />
      </group>
      <Sparks sec={sec} heat={heat} group={group} enabled={!reduced} />

      <mesh rotation-x={-Math.PI / 2} position={[0, b.minY, 0]}>
        <planeGeometry args={[60, 60]} />
        <MeshReflectorMaterial
          resolution={mobile ? 256 : 768}
          blur={[400, 120]}
          mixBlur={1}
          mixStrength={3}
          mixContrast={1}
          mirror={0.6}
          depthScale={1.1}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.3}
          roughness={0.85}
          metalness={0.5}
          color="#2c3337"
        />
      </mesh>
      <HotLight heat={heat} length={sec.length} group={group} />

      <EffectComposer multisampling={mobile ? 0 : 4}>
        <Bloom intensity={1.1} luminanceThreshold={1} luminanceSmoothing={0.25} mipmapBlur />
        <Vignette offset={0.28} darkness={0.6} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      </EffectComposer>
    </>
  )
}

/** Orange light thrown from the hot end onto the floor and nearby faces. */
function HotLight({ heat, length, group }: { heat: RefObject<Heat>; length: number; group: RefObject<THREE.Group | null> }) {
  const l = useRef<THREE.PointLight>(null)
  useFrame(() => {
    const h = heat.current
    if (!l.current || !h) return
    const k = Math.max(0, (h.temp - 520) / 750)
    l.current.intensity = k * k * 9
    l.current.position.set(length / 2 + 0.5 + (group.current?.position.x ?? 0), 0.25, 0.3)
  })
  return <pointLight ref={l} color="#FF8A1E" intensity={0} distance={5} decay={1.6} />
}

/* ---------- the stage with its HTML controls ---------- */

type StageProps = { shape: ShapeId; label: string; dims: string[]; sizeControl?: ReactNode }

export default function ProductStage({ shape, label, dims, sizeControl }: StageProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const sec = section(shape)
  const heat = useRef<Heat>({ temp: reduced ? 20 : 1300, spread: 1, holding: false })
  const [view, setView] = useState<View>('angle')
  const [viewTick, setViewTick] = useState(0)
  const [showDims, setShowDims] = useState(true)
  const [holding, setHolding] = useState(false)
  const [temp, setTemp] = useState(heat.current.temp)
  const [visible, setVisible] = useState(true)
  const [full, setFull] = useState(false)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '120px' })
    io.observe(el)
    const fs = () => setFull(document.fullscreenElement === el)
    document.addEventListener('fullscreenchange', fs)
    return () => { io.disconnect(); document.removeEventListener('fullscreenchange', fs) }
  }, [])

  const hold = (on: boolean) => {
    // Each fresh press starts at the cut end and creeps back along the bar.
    if (on && !heat.current.holding && heat.current.temp < 760) heat.current.spread = 0
    heat.current.holding = on
    setHolding(on)
    if (on) setTouched(true)
  }
  const onInteract = useCallback(() => setTouched(true), [])
  const go = (v: View) => { setView(v); setViewTick((t) => t + 1); setTouched(true) }
  const toggleFull = () => {
    const el = wrap.current
    if (!el) return
    if (document.fullscreenElement) document.exitFullscreen()
    else el.requestFullscreen?.()
  }

  const rounded = Math.round(temp / 5) * 5
  const phase = holding ? 'Heating the cut end' : temp > 60 ? 'Cooling in air' : 'Cold, as delivered'

  return (
    <div className="stage" ref={wrap} data-full={full || undefined} data-hot={temp > 600 || undefined}>
      <div className="stage-canvas" aria-hidden="true">
        <Canvas
          frameloop={visible ? 'always' : 'never'}
          dpr={[1, 1.75]}
          camera={{ position: [8, 3, 8], fov: 30, near: 0.1, far: 60 }}
          gl={{ antialias: false, powerPreference: 'high-performance' }}
        >
          <Scene
            shape={shape}
            sec={sec}
            view={view}
            viewTick={viewTick}
            heat={heat}
            dims={dims}
            showDims={showDims}
            reduced={reduced}
            onReadout={setTemp}
            onInteract={onInteract}
          />
        </Canvas>
      </div>
      <p className="sr">
        Interactive 3D model of {/^[aeiou]/i.test(label) ? 'an' : 'a'} {label}. Use the view buttons to see it from the side, the end or the top,
        and the heat button to heat the cut end.
      </p>

      <div className="stage-temp" style={{ ['--c' as string]: tempColor(Math.max(temp, 20)) }} aria-live="off">
        <span className="stage-temp-n num">{fmtTemp(rounded)} °C</span>
        <span className="stage-temp-l">{phase}</span>
      </div>

      {sizeControl && <div className="stage-size">{sizeControl}</div>}

      <div className="stage-bar" role="toolbar" aria-label="3D view">
        <div className="stage-seg" role="group" aria-label="Camera">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => go(v.id)}>{v.label}</button>
          ))}
        </div>
        <button type="button" className="stage-btn" aria-pressed={showDims} onClick={() => setShowDims((s) => !s)}>
          Sizes
        </button>
        <button
          type="button"
          className="stage-heat"
          aria-pressed={holding}
          onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* synthetic pointer */ } hold(true) }}
          onPointerUp={() => hold(false)}
          onPointerCancel={() => hold(false)}
          onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); hold(true) } }}
          onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') hold(false) }}
          onBlur={() => hold(false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <span className="stage-heat-dot" aria-hidden="true" />
          {holding ? 'Heating' : 'Hold to heat'}
        </button>
        <button type="button" className="stage-btn stage-icon" onClick={toggleFull} aria-label={full ? 'Exit full screen' : 'Full screen'}>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
            {full
              ? <path d="M8 3v5H3M12 3v5h5M8 17v-5H3M12 17v-5h5" />
              : <path d="M3 8V3h5M17 8V3h-5M3 12v5h5M17 12v5h-5" />}
          </svg>
        </button>
      </div>

      <p className={`stage-hint${touched ? ' is-gone' : ''}`} aria-hidden="true">Drag to turn it</p>
    </div>
  )
}

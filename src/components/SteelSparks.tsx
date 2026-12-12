/*
 * Steel sparks: the home hero's product, drawn as glitter sampled from the product photos.
 *
 * Idea from "Particle Text" by Cojeev (MIT, https://21st.dev/@luv-jeri_c92deb60/components/particle-text):
 * sample the real pixels of a shape into particles that gather into it and part around
 * the pointer. Here the samples come from photos of each product (scripts/make-sparks.py),
 * so lit faces get more and brighter points and the bar keeps its real light and shade.
 *
 * Added for Sunrise, in plain WebGL2 (no 3D library on the home page):
 * - the cloud has depth along the bar and tilts toward the pointer
 * - the pointer grinds the steel: points scatter, glow with heat and cool back to grey,
 *   and streaks of grinder sparks fly off and bounce on the floor
 * - a click or tap strikes the bar
 * - switching product melts the bar into a glowing spray that pours into the next one,
 *   filling from the cut end, and cools to steel as each point lands
 * - a slow glint of light runs along the bar, and the floor shows a faint reflection
 * Reduced motion: a still image of the product, redrawn when the product changes.
 */
import { useEffect, useRef } from 'react'
import type { ShapeId } from '@/data/site'

type Homes = { x: Float32Array; y: Float32Array; z: Float32Array; light: Float32Array; floor: number }

const cache = new Map<string, Promise<Homes>>()
function loadHomes(slug: ShapeId, n: number): Promise<Homes> {
  const key = `${slug}:${n}`
  let p = cache.get(key)
  if (!p) {
    p = fetch(`/sparks/${slug}.bin`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer() })
      .then((buf) => {
        const w = new Uint32Array(buf)
        const count = Math.min(n, w[0])
        const h: Homes = { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), light: new Float32Array(n), floor: 0 }
        let floor = -1
        for (let i = 0; i < n; i++) {
          const q = w[1 + (i % count)] // repeat if a file has fewer points than asked for
          h.x[i] = (q & 2047) / 2047 - 0.5
          h.y[i] = ((q >>> 11) & 2047) / 2047 - 0.5
          h.light[i] = ((q >>> 22) & 63) / 63
          h.z[i] = (0.5 - ((q >>> 28) & 15) / 15) * 0.42 // the cut end is nearest
          if (h.y[i] > floor) floor = h.y[i]
        }
        h.floor = floor + 0.012
        return h
      })
    cache.set(key, p)
    p.catch(() => cache.delete(key))
  }
  return p
}

const POINT_VS = `#version 300 es
in vec3 aPos; in float aLight; in float aHeat; in float aSeed;
uniform vec2 uRes; uniform vec2 uCenter; uniform float uScale; uniform float uDpr;
uniform mat3 uRot; uniform float uFocal; uniform float uTime; uniform float uSweep;
uniform vec3 uMouse; uniform float uSize; uniform float uMirror; uniform float uFloor;
out vec3 vCol; out float vA;
vec3 ramp(float h) {
  vec3 c = mix(vec3(.45,.06,.02), vec3(.91,.36,.08), smoothstep(.0,.35,h));
  c = mix(c, vec3(.96,.62,.12), smoothstep(.3,.6,h));
  return mix(c, vec3(1.,.93,.75), smoothstep(.6,1.,h));
}
void main() {
  vec3 w = aPos;
  float fade = 1.;
  if (uMirror > .5) { float d = w.y - uFloor; w.y = uFloor - d; fade = exp(d * 14.) * .16; }
  vec3 p = uRot * w;
  float k = uFocal / (uFocal - p.z);
  vec2 s = uCenter + p.xy * uScale * k;
  gl_Position = vec4(s.x / uRes.x * 2. - 1., 1. - s.y / uRes.y * 2., 0., 1.);
  float L = aLight;
  float h = clamp(aHeat, 0., 1.);
  float hk = smoothstep(.04, .4, h);
  float tw = .8 + .2 * sin(uTime * (1.6 + aSeed * 5.) + aSeed * 60.);
  float g = dot(aPos.xy, vec2(.83, -.56)) - uSweep;
  float glint = exp(-g * g / .0022) * (.25 + L * .9);
  vec2 dm = aPos.xy - uMouse.xy;
  float lamp = exp(-dot(dm, dm) / .007) * uMouse.z;
  vec3 steel = mix(vec3(.40,.46,.52), vec3(.92,.96,1.), L) * (.5 + .5 * L);
  vec3 col = mix(steel * tw, ramp(h) * 1.5, hk);
  col += vec3(1., .96, .88) * (glint * .75 + lamp * .5) * (1. - hk * .6);
  vCol = col * fade;
  vA = .35 + .65 * max(L, hk);
  gl_PointSize = uSize * uDpr * k * (.8 + .55 * L + hk * 1.1 + lamp * .5 + glint * .35);
}`

const POINT_FS = `#version 300 es
precision mediump float;
in vec3 vCol; in float vA; uniform float uGain; out vec4 o;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  if (d > 1.) discard;
  float a = (1. - d); a = a * a * .55 + smoothstep(.55, .0, d) * .7;
  vec3 c = vCol * vA * a * uGain;
  o = vec4(c, max(c.r, max(c.g, c.b)));
}`

const SPARK_VS = `#version 300 es
in vec3 aPos; in float aLife; in vec2 aUv;
uniform vec2 uRes; uniform vec2 uCenter; uniform float uScale; uniform mat3 uRot; uniform float uFocal;
out float vLife; out vec2 vUv;
void main() {
  vec3 p = uRot * aPos;
  float k = uFocal / (uFocal - p.z);
  vec2 s = uCenter + p.xy * uScale * k;
  gl_Position = vec4(s.x / uRes.x * 2. - 1., 1. - s.y / uRes.y * 2., 0., 1.);
  vLife = aLife; vUv = aUv;
}`

const SPARK_FS = `#version 300 es
precision mediump float;
in float vLife; in vec2 vUv; out vec4 o;
void main() {
  float a = pow(1. - vUv.y, 1.6) * (1. - abs(vUv.x));
  vec3 c = mix(vec3(.8,.12,.02), vec3(1.,.55,.1), smoothstep(.0,.45,vLife));
  c = mix(c, vec3(1.,.95,.8), smoothstep(.5,.95,vLife));
  c *= a * (.35 + vLife) * 1.6;
  o = vec4(c, max(c.r, max(c.g, c.b)));
}`

function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const prog = gl.createProgram()!
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const sh = gl.createShader(type)!
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader')
    gl.attachShader(prog, sh)
  }
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link')
  const u = (name: string) => gl.getUniformLocation(prog, name)
  return { prog, u }
}

type Props = {
  shape: ShapeId
  /** Called when someone grinds or strikes the bar, so the hero can hold the product. */
  onEngage?: () => void
}

export function SteelSparks({ shape, onEngage }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const api = useRef<{ setShape: (s: ShapeId) => void } | null>(null)
  const engage = useRef(onEngage)
  engage.current = onEngage
  const first = useRef(shape)

  useEffect(() => {
    const canvas = canvasRef.current!
    const wrap = wrapRef.current!
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true, alpha: true })
    if (!gl) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const small = window.innerWidth < 700
    const N = small ? 6500 : 14000
    const EMBERS = small ? 90 : 200
    const SPARKS = small ? 500 : 1100

    let pts: ReturnType<typeof compile>, spk: ReturnType<typeof compile>
    try {
      pts = compile(gl, POINT_VS, POINT_FS)
      spk = compile(gl, SPARK_VS, SPARK_FS)
    } catch { return }

    // ---- particle state, in units of the product box (1 = box side) ----
    const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N)
    const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N)
    const hx = new Float32Array(N), hy = new Float32Array(N), hz = new Float32Array(N)
    const light = new Float32Array(N), heat = new Float32Array(N), seed = new Float32Array(N), wake = new Float32Array(N)
    for (let i = 0; i < N; i++) seed[i] = Math.random()
    let ready = false
    let floor = 0.3
    const pointData = new Float32Array(N * 6)

    const ex = new Float32Array(EMBERS), ey = new Float32Array(EMBERS), ez = new Float32Array(EMBERS), es = new Float32Array(EMBERS)
    const emberData = new Float32Array(EMBERS * 6)

    // grinder sparks: position, velocity, life left, life span
    const sx = new Float32Array(SPARKS), sy = new Float32Array(SPARKS), sz = new Float32Array(SPARKS)
    const svx = new Float32Array(SPARKS), svy = new Float32Array(SPARKS), svz = new Float32Array(SPARKS)
    const sl = new Float32Array(SPARKS), sm = new Float32Array(SPARKS).fill(1)
    let sNext = 0
    const sparkData = new Float32Array(SPARKS * 6 * 6)

    const pointBuf = gl.createBuffer(), emberBuf = gl.createBuffer(), sparkBuf = gl.createBuffer()
    const pointVao = gl.createVertexArray(), emberVao = gl.createVertexArray(), sparkVao = gl.createVertexArray()
    const attrib = (prog: WebGLProgram, name: string, size: number, stride: number, off: number) => {
      const loc = gl.getAttribLocation(prog, name)
      if (loc < 0) return
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4)
    }
    for (const [vao, buf, data] of [[pointVao, pointBuf, pointData], [emberVao, emberBuf, emberData]] as const) {
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
      attrib(pts.prog, 'aPos', 3, 6, 0)
      attrib(pts.prog, 'aLight', 1, 6, 3)
      attrib(pts.prog, 'aHeat', 1, 6, 4)
      attrib(pts.prog, 'aSeed', 1, 6, 5)
    }
    gl.bindVertexArray(sparkVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf)
    gl.bufferData(gl.ARRAY_BUFFER, sparkData.byteLength, gl.DYNAMIC_DRAW)
    attrib(spk.prog, 'aPos', 3, 6, 0)
    attrib(spk.prog, 'aLife', 1, 6, 3)
    attrib(spk.prog, 'aUv', 2, 6, 4)
    gl.bindVertexArray(null)

    // ---- layout ----
    let W = 1, H = 1, dpr = 1, S = 600, cx = 0, cy = 0
    const layout = () => {
      dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2)
      W = canvas.clientWidth || 1
      H = canvas.clientHeight || 1
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      if (W < 700) { S = Math.min(W * 0.82, 460); cx = W / 2; cy = Math.min(window.innerHeight * 0.27, 240) }
      else { S = Math.min(W * 0.68, H * 0.88); cx = W * 0.6; cy = H * 0.37 }
    }
    layout()

    // ---- pointer ----
    const m = { x: 9, y: 9, vx: 0, vy: 0, speed: 0, on: false, lamp: 0, t: 0 }
    let tiltX = 0, tiltY = 0, rx = 0, ry = 0
    const toWorld = (cxp: number, cyp: number) => {
      const r = canvas.getBoundingClientRect()
      return { x: (cxp - r.left - cx) / S, y: (cyp - r.top - cy) / S, inside: cyp >= r.top && cyp <= r.bottom && cxp >= r.left - 200 && cxp <= r.right }
    }
    const onMove = (e: PointerEvent) => {
      const p = toWorld(e.clientX, e.clientY)
      const now = performance.now() / 1000
      if (m.on && p.inside) {
        const dt = Math.max(1 / 240, now - m.t)
        m.vx = m.vx * 0.6 + ((p.x - m.x) / dt) * 0.4
        m.vy = m.vy * 0.6 + ((p.y - m.y) / dt) * 0.4
      } else { m.vx = 0; m.vy = 0 }
      m.x = p.x; m.y = p.y; m.t = now; m.on = p.inside
      const r = canvas.getBoundingClientRect()
      tiltY = p.inside ? ((e.clientX - r.left) / r.width - 0.5) * 0.5 : 0
      tiltX = p.inside ? -((e.clientY - r.top) / r.height - 0.5) * 0.28 : 0
    }
    const onLeave = () => { m.on = false; tiltX = 0; tiltY = 0 }
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest('a, button, input, select, textarea, label')) return
      const p = toWorld(e.clientX, e.clientY)
      if (!p.inside) return
      strike(p.x, p.y)
      engage.current?.()
    }

    // ---- simulation ----
    let t = 0
    const spark = (x: number, y: number, z: number, vxx: number, vyy: number, vzz: number, life: number) => {
      const k = sNext
      sNext = (sNext + 1) % SPARKS
      sx[k] = x; sy[k] = y; sz[k] = z; svx[k] = vxx; svy[k] = vyy; svz[k] = vzz; sl[k] = life; sm[k] = life
    }
    const strike = (x: number, y: number) => {
      const R = 0.2
      for (let i = 0; i < N; i++) {
        const dx = px[i] - x, dy = py[i] - y
        const d = Math.hypot(dx, dy)
        if (d < R) {
          const f = 1 - d / R
          const id = 1 / (d || 1e-3)
          vx[i] += dx * id * f * 1.6
          vy[i] += dy * id * f * 1.6 - f * 0.3
          vz[i] += (Math.random() - 0.5) * f * 1.4
          heat[i] = Math.min(1, heat[i] + f * 1.1)
        }
      }
      for (let k = 0; k < 140; k++) {
        const a = Math.random() * Math.PI * 2
        const v = 0.4 + Math.random() * 1.5
        spark(x, y, 0, Math.cos(a) * v, Math.sin(a) * v - 0.5, (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.8)
      }
    }

    const retarget = (h: Homes, intro: boolean) => {
      floor = h.floor
      for (let i = 0; i < N; i++) {
        hx[i] = h.x[i]; hy[i] = h.y[i]; hz[i] = h.z[i]; light[i] = h.light[i]
        if (reduced) { px[i] = hx[i]; py[i] = hy[i]; pz[i] = hz[i]; heat[i] = 0; continue }
        if (intro) {
          // a pool of molten metal below the product that fountains up into it
          px[i] = hx[i] * 0.7 + (Math.random() - 0.5) * 0.25
          py[i] = floor + 0.05 + Math.random() * 0.25
          pz[i] = (Math.random() - 0.5) * 0.3
          vx[i] = 0; vy[i] = 0; vz[i] = 0
        } else {
          // set, not add: back-to-back changes must not pile up into an explosion
          vx[i] = (Math.random() - 0.5) * 0.7
          vy[i] = -(0.25 + Math.random() * 0.85)
          vz[i] = (Math.random() - 0.5) * 0.7
        }
        heat[i] = Math.max(heat[i], 0.7 + Math.random() * 0.3)
        // pour in from the cut end (left) toward the far end
        wake[i] = t + 0.12 + (hx[i] + 0.5) * 0.65 + Math.random() * 0.14
      }
      if (!reduced && !intro) {
        for (let k = 0; k < 160; k++) {
          const i = (Math.random() * N) | 0
          spark(px[i], py[i], pz[i], (Math.random() - 0.5) * 1.2, -0.3 - Math.random() * 1.2, 0, 0.5 + Math.random() * 0.7)
        }
      }
      ready = true
    }

    const resetEmber = (k: number, initial: boolean) => {
      const x0 = -cx / S, x1 = (W - cx) / S, y0 = -cy / S, y1 = (H - cy) / S
      ex[k] = x0 + Math.random() * (x1 - x0)
      ey[k] = initial ? y0 + Math.random() * (y1 - y0) : y1 + Math.random() * 0.05
      ez[k] = (Math.random() - 0.5) * 0.6
      es[k] = Math.random()
    }
    for (let k = 0; k < EMBERS; k++) resetEmber(k, true)

    const step = (dt: number) => {
      t += dt
      // pointer smoothing
      m.speed = Math.hypot(m.vx, m.vy)
      m.vx *= Math.exp(-dt * 6); m.vy *= Math.exp(-dt * 6)
      m.lamp += ((m.on ? 1 : 0) - m.lamp) * Math.min(1, dt * 5)
      rx += (tiltX - rx) * Math.min(1, dt * 3)
      ry += (tiltY - ry) * Math.min(1, dt * 3)

      const R = 0.075, R2 = R * R
      const grind = m.on ? Math.min(m.speed, 4) : 0
      const decay = Math.exp(-dt * 1.25)
      const sprDecay = Math.exp(-dt * 7.5)
      const freeDrag = Math.exp(-dt * 1.4)
      let touched = 0
      for (let i = 0; i < N; i++) {
        let x = px[i], y = py[i], z = pz[i]
        let ax = vx[i], ay = vy[i], az = vz[i]
        if (t < wake[i]) {
          ay += 1.5 * dt
          ax *= freeDrag; ay *= freeDrag; az *= freeDrag
        } else {
          const s = seed[i]
          const tx = hx[i] + Math.sin(t * 1.3 + s * 40) * 0.0012
          const ty = hy[i] + Math.cos(t * 1.1 + s * 30) * 0.0012
          ax += (tx - x) * 70 * dt
          ay += (ty - y) * 70 * dt
          az += (hz[i] - z) * 70 * dt
          ax *= sprDecay; ay *= sprDecay; az *= sprDecay
        }
        let h = heat[i] * decay
        if (m.on) {
          const dx = x - m.x, dy = y - m.y
          const d2 = dx * dx + dy * dy
          if (d2 < R2) {
            const d = Math.sqrt(d2) || 1e-4
            const f = (1 - d / R) * (1 - d / R)
            const push = f * (0.3 + grind * 0.55) * dt * 9
            ax += (dx / d) * push - (dy / d) * push * 0.55
            ay += (dy / d) * push + (dx / d) * push * 0.55
            az += (Math.random() - 0.5) * push * 3
            ax += (Math.random() - 0.5) * push * 1.5
            ay += (Math.random() - 0.5) * push * 1.5
            h += f * (0.35 + grind * 1.2) * dt * 7
            touched++
          }
        }
        // heat follows how far a point is from home: displaced steel glows, landed steel cools
        const ox = x - hx[i], oy = y - hy[i]
        const disp = Math.sqrt(ox * ox + oy * oy)
        h = Math.max(h, Math.min(0.9, disp * 4.5) * (t < wake[i] + 0.6 ? 1 : 0.6))
        if (h > 1) h = 1
        // molten drips while hot
        if (h > 0.55 && Math.random() < h * dt * 0.05) spark(x, y, z, ax * 0.5 + (Math.random() - 0.5) * 0.3, ay * 0.5 - Math.random() * 0.4, 0, 0.3 + Math.random() * 0.5)
        x += ax * dt; y += ay * dt; z += az * dt
        px[i] = x; py[i] = y; pz[i] = z
        vx[i] = ax; vy[i] = ay; vz[i] = az
        heat[i] = h
      }

      // grinding throws a stream of sparks off the bar, away from the direction of travel
      if (touched > 10 && grind > 0.12) {
        const n = Math.min(14, Math.round(grind * 260 * dt + Math.random()))
        const len = m.speed || 1
        const bx = -m.vx / len, by = -m.vy / len
        for (let k = 0; k < n; k++) {
          const a = (Math.random() - 0.5) * 1.1
          const ca = Math.cos(a), sa = Math.sin(a)
          const dx = bx * ca - by * sa, dy = bx * sa + by * ca
          const v = 0.5 + Math.random() * 1.3 + grind * 0.15
          spark(m.x + (Math.random() - 0.5) * 0.01, m.y + (Math.random() - 0.5) * 0.01, 0, dx * v, dy * v - 0.35, (Math.random() - 0.5) * 0.4, 0.35 + Math.random() * 0.7)
        }
        engage.current?.()
      }

      // sparks: gravity, drag, bounce on the floor
      const sDrag = Math.exp(-dt * 0.9)
      for (let k = 0; k < SPARKS; k++) {
        if (sl[k] <= 0) continue
        sl[k] -= dt
        svy[k] += 2.2 * dt
        svx[k] *= sDrag; svy[k] *= sDrag; svz[k] *= sDrag
        sx[k] += svx[k] * dt; sy[k] += svy[k] * dt; sz[k] += svz[k] * dt
        if (sy[k] > floor && svy[k] > 0) { sy[k] = floor; svy[k] *= -0.32; svx[k] *= 0.7 }
      }

      // embers rise through the hero
      const yTop = -cy / S - 0.05
      for (let k = 0; k < EMBERS; k++) {
        ey[k] -= (0.025 + es[k] * 0.06) * dt
        ex[k] += Math.sin(t * 0.8 + es[k] * 30) * 0.008 * dt
        if (ey[k] < yTop) resetEmber(k, false)
      }
    }

    // ---- drawing ----
    const rot = new Float32Array(9)
    const draw = () => {
      if (!ready) return
      const sway = reduced ? 0 : Math.sin(t * 0.3) * 0.06
      const a = ry + sway, b = rx
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b)
      // R = Ry(a) * Rx(b), column-major
      rot[0] = ca; rot[1] = 0; rot[2] = -sa
      rot[3] = sa * sb; rot[4] = cb; rot[5] = ca * sb
      rot[6] = sa * cb; rot[7] = -sb; rot[8] = ca * cb

      for (let i = 0, o = 0; i < N; i++, o += 6) {
        pointData[o] = px[i]; pointData[o + 1] = py[i]; pointData[o + 2] = pz[i]
        pointData[o + 3] = light[i]; pointData[o + 4] = heat[i]; pointData[o + 5] = seed[i]
      }
      for (let k = 0, o = 0; k < EMBERS; k++, o += 6) {
        emberData[o] = ex[k]; emberData[o + 1] = ey[k]; emberData[o + 2] = ez[k]
        emberData[o + 3] = 0.2; emberData[o + 4] = 0.35 + es[k] * 0.45; emberData[o + 5] = es[k]
      }

      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)

      gl.useProgram(pts.prog)
      gl.uniform2f(pts.u('uRes'), W, H)
      gl.uniform2f(pts.u('uCenter'), cx, cy)
      gl.uniform1f(pts.u('uScale'), S)
      gl.uniform1f(pts.u('uDpr'), dpr)
      gl.uniformMatrix3fv(pts.u('uRot'), false, rot)
      gl.uniform1f(pts.u('uFocal'), 2.4)
      gl.uniform1f(pts.u('uTime'), t)
      gl.uniform1f(pts.u('uSweep'), reduced ? 9 : ((t / 7) % 1) * 2.6 - 1.3)
      gl.uniform3f(pts.u('uMouse'), m.x, m.y, m.lamp)
      gl.uniform1f(pts.u('uFloor'), floor)
      const size = Math.max(2, Math.min(3.4, S / 230))

      // embers
      gl.uniform1f(pts.u('uSize'), size * 1.6)
      gl.uniform1f(pts.u('uGain'), 0.7)
      gl.uniform1f(pts.u('uMirror'), 0)
      gl.bindVertexArray(emberVao)
      gl.bindBuffer(gl.ARRAY_BUFFER, emberBuf)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, emberData)
      if (!reduced) gl.drawArrays(gl.POINTS, 0, EMBERS)

      // the product, then its reflection on the floor
      gl.bindVertexArray(pointVao)
      gl.bindBuffer(gl.ARRAY_BUFFER, pointBuf)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pointData)
      gl.uniform1f(pts.u('uSize'), size)
      gl.uniform1f(pts.u('uGain'), small ? 1.7 : 1.45)
      gl.drawArrays(gl.POINTS, 0, N)
      gl.uniform1f(pts.u('uMirror'), 1)
      gl.drawArrays(gl.POINTS, 0, N)

      // sparks as streaks
      let v = 0
      const wdt = 1.5 / S
      for (let k = 0; k < SPARKS; k++) {
        if (sl[k] <= 0) continue
        const life = sl[k] / sm[k]
        const hx0 = sx[k], hy0 = sy[k], hz0 = sz[k]
        const tl = 0.03 + life * 0.02
        let tx = hx0 - svx[k] * tl, ty = hy0 - svy[k] * tl
        const tz = hz0 - svz[k] * tl
        let dx = hx0 - tx, dy = hy0 - ty
        let len = Math.hypot(dx, dy)
        if (len < 0.004) { tx = hx0 - 0.004; ty = hy0; dx = 0.004; dy = 0; len = 0.004 }
        const nx = (-dy / len) * wdt, ny = (dx / len) * wdt
        const put = (x: number, y: number, z: number, u: number, w: number) => {
          sparkData[v++] = x; sparkData[v++] = y; sparkData[v++] = z
          sparkData[v++] = life; sparkData[v++] = u; sparkData[v++] = w
        }
        put(hx0 + nx, hy0 + ny, hz0, -1, 0); put(hx0 - nx, hy0 - ny, hz0, 1, 0); put(tx + nx, ty + ny, tz, -1, 1)
        put(tx + nx, ty + ny, tz, -1, 1); put(hx0 - nx, hy0 - ny, hz0, 1, 0); put(tx - nx, ty - ny, tz, 1, 1)
      }
      if (v) {
        gl.useProgram(spk.prog)
        gl.uniform2f(spk.u('uRes'), W, H)
        gl.uniform2f(spk.u('uCenter'), cx, cy)
        gl.uniform1f(spk.u('uScale'), S)
        gl.uniformMatrix3fv(spk.u('uRot'), false, rot)
        gl.uniform1f(spk.u('uFocal'), 2.4)
        gl.bindVertexArray(sparkVao)
        gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, sparkData, 0, v)
        gl.drawArrays(gl.TRIANGLES, 0, v / 6)
      }
      gl.bindVertexArray(null)
    }

    // ---- product changes ----
    let want: ShapeId = first.current
    let loaded = false
    let visible = true
    let pending: ShapeId | null = null
    const show = (slug: ShapeId) => {
      want = slug
      // off screen: apply only the latest product once the hero is back in view
      if (loaded && !visible && !reduced) { pending = slug; return }
      pending = null
      loadHomes(slug, N).then((h) => {
        if (want !== slug) return
        retarget(h, !loaded)
        loaded = true
        if (reduced) draw()
      }).catch(() => { /* no data: the hero still reads without the effect */ })
    }
    api.current = { setShape: (s) => { if (s !== want) show(s) } }
    show(first.current)
    // fetch the rest once the first product is in, so switching is instant
    const idle = window.setTimeout(() => {
      for (const s of ['billets', 'round-bars', 'square-bars', 'hexagonal-bars', 'angles', 'channels', 'i-beams'] as ShapeId[]) loadHomes(s, N)
    }, 2500)

    // ---- loop ----
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && pending) show(pending)
    }, { threshold: 0.01 })
    io.observe(wrap)
    const ro = new ResizeObserver(() => { layout(); if (reduced) draw() })
    ro.observe(canvas)
    let raf = 0, last = performance.now()
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(1 / 30, (now - last) / 1000)
      last = now
      if (!visible || document.hidden || !ready) return
      step(dt)
      draw()
    }
    if (!reduced) {
      raf = requestAnimationFrame(loop)
      window.addEventListener('pointermove', onMove, { passive: true })
      window.addEventListener('pointerdown', onDown)
      document.documentElement.addEventListener('pointerleave', onLeave)
    }

    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(idle)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      api.current = null
      // free GPU objects but keep the context: React may mount this canvas again
      for (const b of [pointBuf, emberBuf, sparkBuf]) gl.deleteBuffer(b)
      for (const v of [pointVao, emberVao, sparkVao]) gl.deleteVertexArray(v)
      gl.deleteProgram(pts.prog)
      gl.deleteProgram(spk.prog)
    }
  }, [])

  useEffect(() => { api.current?.setShape(shape) }, [shape])

  return (
    <div ref={wrapRef} className="molten" aria-hidden="true">
      <div className="molten-glow" />
      <canvas ref={canvasRef} />
    </div>
  )
}

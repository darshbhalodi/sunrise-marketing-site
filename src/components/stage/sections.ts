/* Real-proportioned cross-sections for the 3D stage, modelled on the reference photos:
   root fillets on angles, channels and beams, rounded billet corners, chamfered ends on
   bright bars. Units: the largest cross-section dimension is about 1. */
import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { ShapeId } from '@/data/site'

type V = [number, number]
export type Finish = 'bright' | 'rolled' | 'scale'
/** A dimension line drawn across the cut face, in section coordinates. */
export type Dim = { a: V; b: V; side: V; part: number; prefix?: string; suffix?: string }

export type Section = {
  pts: V[]
  length: number
  finish: Finish
  chamfer: number
  dims: Dim[]
}

/** Fillet each corner of a polygon with its own radius (0 keeps it sharp). */
function fillet(pts: V[], radii: number[], seg = 10): V[] {
  const out: V[] = []
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], r = radii[i] ?? 0
    if (!r) { out.push(p); continue }
    const ux = a[0] - p[0], uy = a[1] - p[1], vx = b[0] - p[0], vy = b[1] - p[1]
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy)
    const u: V = [ux / lu, uy / lu], v: V = [vx / lv, vy / lv]
    const half = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) / 2
    const d = r / Math.tan(half)
    const t1: V = [p[0] + u[0] * d, p[1] + u[1] * d]
    const t2: V = [p[0] + v[0] * d, p[1] + v[1] * d]
    const bis: V = [u[0] + v[0], u[1] + v[1]]
    const lb = Math.hypot(bis[0], bis[1])
    const h = r / Math.sin(half)
    const c: V = [p[0] + (bis[0] / lb) * h, p[1] + (bis[1] / lb) * h]
    const a1 = Math.atan2(t1[1] - c[1], t1[0] - c[0])
    const a2 = Math.atan2(t2[1] - c[1], t2[0] - c[0])
    let da = a2 - a1
    while (da > Math.PI) da -= Math.PI * 2
    while (da < -Math.PI) da += Math.PI * 2
    for (let k = 0; k <= seg; k++) {
      const ang = a1 + (da * k) / seg
      out.push([c[0] + Math.cos(ang) * r, c[1] + Math.sin(ang) * r])
    }
  }
  return out
}

const ring = (r: number, n = 96): V[] =>
  Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r] as V)

/** Move points so the bounding box is centred on 0,0. */
function centre(pts: V[]): V[] {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2
  return pts.map(([x, y]) => [x - cx, y - cy])
}

function build(id: ShapeId): Section {
  switch (id) {
    case 'billets': {
      const s = 1, r = 0.075
      const pts = centre(fillet([[0, 0], [s, 0], [s, s], [0, s]], [r, r, r, r]))
      return { pts, length: 4.4, finish: 'scale', chamfer: 0.008,
        dims: [{ a: [-.5, -.5], b: [.5, -.5], side: [0, -1], part: 0 }, { a: [.5, -.5], b: [.5, .5], side: [1, 0], part: 1 }] }
    }
    case 'square-bars': {
      const s = 0.62, r = 0.03
      const pts = centre(fillet([[0, 0], [s, 0], [s, s], [0, s]], [r, r, r, r]))
      return { pts, length: 5.4, finish: 'rolled', chamfer: 0.012,
        dims: [{ a: [-s / 2, -s / 2], b: [s / 2, -s / 2], side: [0, -1], part: 0 }, { a: [s / 2, -s / 2], b: [s / 2, s / 2], side: [1, 0], part: 0 }] }
    }
    case 'round-bars': {
      const d = 0.62
      return { pts: ring(d / 2), length: 5.8, finish: 'bright', chamfer: 0.03,
        dims: [{ a: [-d / 2, -d / 2], b: [d / 2, -d / 2], side: [0, -1], part: 0, prefix: 'Ø ' }] }
    }
    case 'hexagonal-bars': {
      const af = 0.58, R = af / Math.sqrt(3)
      const corners = Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * R, Math.sin((i * Math.PI) / 3) * R] as V)
      return { pts: fillet(corners, corners.map(() => 0.018), 6), length: 6, finish: 'bright', chamfer: 0.028,
        dims: [{ a: [R * 0.75, -af / 2], b: [R * 0.75, af / 2], side: [1, 0], part: 0, suffix: ' A/F' }] }
    }
    case 'angles': {
      const a = 1, t = 0.1
      const pts = centre(fillet(
        [[0, 0], [a, 0], [a, t], [t, t], [t, a], [0, a]],
        [0.012, 0.01, t * 0.45, t * 1.1, t * 0.45, 0.01],
      )).map(([x, y]) => [-x, y] as V) // upright leg at the back, flat leg toward you, as photographed
      return { pts, length: 4.4, finish: 'rolled', chamfer: 0.006,
        dims: [{ a: [.5, -.5], b: [-.5, -.5], side: [0, -1], part: 0 }, { a: [.5, -.5], b: [.5, .5], side: [1, 0], part: 1 }] }
    }
    case 'channels': {
      // Opening upward, as in the trough view: web along the bottom, flanges standing up.
      const h = 1, b = 0.5, tw = 0.07, tf = 0.085
      const pts = centre(fillet(
        [[0, 0], [h, 0], [h, b], [h - tf, b], [h - tf, tw], [tf, tw], [tf, b], [0, b]],
        [0.03, 0.03, 0.012, 0.012, 0.08, 0.08, 0.012, 0.012],
      ))
      return { pts, length: 4.6, finish: 'rolled', chamfer: 0.006,
        dims: [{ a: [-h / 2, -b / 2], b: [h / 2, -b / 2], side: [0, -1], part: 0 }, { a: [h / 2, -b / 2], b: [h / 2, b / 2], side: [1, 0], part: 1 }] }
    }
    case 'i-beams': {
      const h = 1, b = 0.55, tf = 0.08, tw = 0.055, r = 0.075
      const pts = centre(fillet(
        [[-b / 2, 0], [b / 2, 0], [b / 2, tf], [tw / 2, tf], [tw / 2, h - tf], [b / 2, h - tf], [b / 2, h], [-b / 2, h],
          [-b / 2, h - tf], [-tw / 2, h - tf], [-tw / 2, tf], [-b / 2, tf]],
        [0.008, 0.008, 0.014, r, r, 0.014, 0.008, 0.008, 0.014, r, r, 0.014],
      ))
      return { pts, length: 4.8, finish: 'rolled', chamfer: 0.006,
        dims: [{ a: [b / 2, -h / 2], b: [b / 2, h / 2], side: [1, 0], part: 0 }, { a: [-b / 2, -h / 2], b: [b / 2, -h / 2], side: [0, -1], part: 1 }] }
    }
  }
}

const cache = new Map<ShapeId, Section>()
export const section = (id: ShapeId) => cache.get(id) ?? (cache.set(id, build(id)), cache.get(id)!)

/** Extrude a section into a bar lying along +x, its cut face at +length/2. */
export function barGeometry(s: Section): THREE.BufferGeometry {
  const shape = new THREE.Shape(s.pts.map(([x, y]) => new THREE.Vector2(x, y)))
  const c = s.chamfer
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: s.length - c * 2,
    bevelEnabled: c > 0,
    bevelThickness: c,
    bevelSize: c,
    bevelOffset: -c,
    bevelSegments: c > 0.015 ? 1 : 2,
    curveSegments: 1,
  })
  g.translate(0, 0, -(s.length - c * 2) / 2)
  g.rotateY(Math.PI / 2)
  // Smooth the fillets and round faces, keep 90° edges crisp.
  const geo = toCreasedNormals(g, Math.PI / 5)
  photoUVs(geo, s)
  return geo
}

/** Lay the photo textures on like a wrapper: u runs around the section (one texture width per
    section span, mirrored), v runs the length of the bar once. Cut ends get a centred square. */
function photoUVs(geo: THREE.BufferGeometry, s: Section) {
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uv = geo.attributes.uv as THREE.BufferAttribute
  const P = s.pts
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1])
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
  const cum = [0]
  for (let i = 0; i < P.length; i++) {
    const q = P[(i + 1) % P.length]
    cum.push(cum[i] + Math.hypot(q[0] - P[i][0], q[1] - P[i][1]))
  }
  const per = cum[P.length]
  const around = (sx: number, sy: number) => {
    let best = Infinity, at = 0
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length]
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1
      const t = Math.max(0, Math.min(1, ((sx - a[0]) * dx + (sy - a[1]) * dy) / l2))
      const d = (a[0] + dx * t - sx) ** 2 + (a[1] + dy * t - sy) ** 2
      if (d < best) { best = d; at = cum[i] + Math.sqrt(l2) * t }
    }
    return at
  }
  for (const grp of geo.groups) {
    const end = Math.min(grp.start + grp.count, pos.count)
    for (let i = grp.start; i < end; i += 3) {
      if (grp.materialIndex === 0) {
        for (let k = i; k < i + 3; k++) uv.setXY(k, -pos.getZ(k) / span + 0.5, pos.getY(k) / span + 0.5)
        continue
      }
      const us = [0, 1, 2].map((k) => around(-pos.getZ(i + k), pos.getY(i + k)))
      // A triangle straddling the start of the outline would smear the texture: unwrap it.
      if (Math.max(...us) - Math.min(...us) > per / 2) us.forEach((u, k) => { if (u < per / 2) us[k] = u + per })
      for (let k = 0; k < 3; k++) uv.setXY(i + k, us[k] / span, pos.getX(i + k) / s.length + 0.5)
    }
  }
  uv.needsUpdate = true
}

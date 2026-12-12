import { useEffect, useRef } from 'react'

/** Sparks thrown off the pointer, like a grinder. Only for fine pointers with motion allowed. */
export function SparkCursor() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const c = ref.current!
    const ctx = c.getContext('2d')!
    type S = { x: number; y: number; vx: number; vy: number; life: number; max: number }
    const sparks: S[] = []
    let lx = 0, ly = 0, raf = 0, running = false
    const resize = () => {
      const d = Math.min(devicePixelRatio || 1, 2)
      c.width = innerWidth * d; c.height = innerHeight * d
      ctx.setTransform(d, 0, 0, d, 0, 0)
    }
    resize()
    const tick = () => {
      ctx.clearRect(0, 0, innerWidth, innerHeight)
      ctx.globalCompositeOperation = 'lighter'
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.vy += 0.18; s.vx *= 0.985; s.x += s.vx; s.y += s.vy; s.life++
        const k = 1 - s.life / s.max
        if (k <= 0) { sparks.splice(i, 1); continue }
        ctx.strokeStyle = k > 0.6 ? `rgba(255,236,190,${k})` : `rgba(245,${Math.round(90 + k * 90)},18,${k})`
        ctx.lineWidth = 1.4 * k + 0.4
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 2.2, s.y - s.vy * 2.2); ctx.stroke()
      }
      ctx.globalCompositeOperation = 'source-over'
      if (sparks.length) raf = requestAnimationFrame(tick)
      else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight) }
    }
    const move = (e: PointerEvent) => {
      const dx = e.clientX - lx, dy = e.clientY - ly
      lx = e.clientX; ly = e.clientY
      const speed = Math.hypot(dx, dy)
      if (speed < 14) return
      const n = Math.min(5, Math.floor(speed / 16))
      for (let i = 0; i < n && sparks.length < 160; i++) {
        const a = Math.atan2(dy, dx) + Math.PI + (Math.random() - 0.5) * 1.4
        const v = 2 + Math.random() * 4
        sparks.push({ x: lx, y: ly, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, life: 0, max: 22 + Math.random() * 22 })
      }
      if (!running) { running = true; raf = requestAnimationFrame(tick) }
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('resize', resize)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', move); window.removeEventListener('resize', resize) }
  }, [])
  return <canvas ref={ref} className="spark-cursor" aria-hidden="true" />
}

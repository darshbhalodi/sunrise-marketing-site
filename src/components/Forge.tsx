import { useEffect, useRef, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { useInView } from 'motion/react'
import { cn } from '@/lib/heat'

/**
 * Lines of type that fill with molten steel like a mould: an outline first, then the
 * metal rises through each line white-hot and cools to the text colour. On a mouse, the
 * letters near the pointer glow hot again.
 */
export function PourText({ lines, as: Tag = 'h1', className, delay = 0, inView = false, id }: {
  lines: string[]; as?: 'h1' | 'h2' | 'p'; className?: string; delay?: number; inView?: boolean; id?: string
}) {
  const ref = useRef<HTMLHeadingElement>(null)
  const seen = useInView(ref, { once: true, amount: 0.5 })
  const go = !inView || seen
  const move = (e: RPointerEvent) => {
    if (e.pointerType !== 'mouse' || !ref.current) return
    for (const el of ref.current.children as HTMLCollectionOf<HTMLElement>) {
      const r = el.getBoundingClientRect()
      el.style.setProperty('--hx', `${e.clientX - r.left}px`)
      el.style.setProperty('--hy', `${e.clientY - r.top}px`)
    }
    ref.current.classList.add('is-warm')
  }
  return (
    <Tag ref={ref} id={id} className={cn('pour', go && 'is-pouring', className)} aria-label={lines.join(' ')}
      onPointerMove={move} onPointerLeave={() => ref.current?.classList.remove('is-warm')}>
      {lines.map((l, i) => (
        <span className="pour-line" key={i} data-text={l} aria-hidden="true" style={{ '--d': `${delay + i * 0.42}s` } as CSSProperties}>{l}</span>
      ))}
    </Tag>
  )
}

/**
 * A paragraph whose words heat up one after another as it scrolls through the screen:
 * cold grey, then glowing, then settled ink. Uses CSS scroll-driven animation where the
 * browser has it; elsewhere it is plain text.
 */
export function HeatWords({ text, className, as: Tag = 'p' }: { text: string; className?: string; as?: 'p' | 'h2' }) {
  const words = text.split(' ')
  return (
    <Tag className={cn('heat-words', className)}>
      {words.map((w, i) => (
        <span key={i} style={{ '--w': i / words.length } as CSSProperties}>{w}{i < words.length - 1 ? ' ' : ''}</span>
      ))}
    </Tag>
  )
}

/**
 * A sawn billet end with a figure punched into it. When it scrolls into view it flashes
 * hot, the stamp hits, and the steel cools.
 */
export function Stamp({ big, unit, className, children, delay = 0 }: {
  big: string; unit?: string; className?: string; children?: ReactNode; delay?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, amount: 0.45 })
  return (
    <div ref={ref} className={cn('stamp', seen && 'is-hit', className)} style={{ '--d': `${delay}s` } as CSSProperties}>
      <span className="stamp-face" aria-hidden="true">
        <b>{big}</b>{unit && <i>{unit}</i>}
      </span>
      {children}
    </div>
  )
}

/** Adds `is-in` to an element the first time it is mostly on screen. */
export function useSeen<T extends Element>(amount = 0.35) {
  const ref = useRef<T>(null)
  const seen = useInView(ref, { once: true, amount })
  return [ref, seen] as const
}

/** Fires `cb` with clientX/clientY relative to the element as CSS variables --mx/--my. */
export function usePointerVars<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const on = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
      el.classList.add('is-pointing')
    }
    const off = () => el.classList.remove('is-pointing')
    el.addEventListener('pointermove', on)
    el.addEventListener('pointerleave', off)
    return () => { el.removeEventListener('pointermove', on); el.removeEventListener('pointerleave', off) }
  }, [])
  return ref
}

/**
 * A burst of sparks, like a grinder catching steel. Render it with a new `key` each time
 * it should fire; it plays once and is purely decorative.
 */
export function Burst({ count = 16 }: { count?: number }) {
  const sparks = useRef(Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5
    const d = 26 + Math.random() * 38
    return { dx: Math.cos(a) * d, dy: Math.sin(a) * d - 14, s: 0.5 + Math.random() * 0.6 }
  }))
  return (
    <span className="burst" aria-hidden="true">
      {sparks.current.map((p, i) => (
        <i key={i} style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--s': p.s } as CSSProperties} />
      ))}
    </span>
  )
}

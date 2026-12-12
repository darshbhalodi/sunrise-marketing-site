import type { CSSProperties } from 'react'
import type { ShapeId } from '@/data/site'
import { cn } from '@/lib/heat'

/**
 * A product cut out of its photo (public/products, made by scripts/make-sparks.py),
 * with a heat layer masked to the steel itself. CSS drives the heat:
 * `.is-hot` creeps it in from the cut end, `.is-quench` plays a hot-to-cold cool-down.
 */
export function ProductShot({ slug, large = false, className, eager = false }: {
  slug: ShapeId
  large?: boolean
  className?: string
  eager?: boolean
}) {
  const src = `/products/${slug}${large ? '' : '-sm'}.webp`
  return (
    <span className={cn('pshot', className)} style={{ '--src': `url(${src})` } as CSSProperties} aria-hidden="true">
      <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} />
      <span className="pshot-heat" />
    </span>
  )
}

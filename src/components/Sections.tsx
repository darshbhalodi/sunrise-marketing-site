import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from 'motion/react'
import { Link, useNavigate } from 'react-router-dom'
import { CONTACT, PRODUCTS } from '@/data/site'
import { Arrow } from './Profile'
import { ProductShot } from './ProductShot'
import { cn } from '@/lib/heat'

export function Crumbs({ items, light = false }: { items: [string, string?][]; light?: boolean }) {
  return (
    <nav className={`crumbs${light ? ' crumbs-light' : ''}`} aria-label="Breadcrumb">
      {items.map(([label, to], i) => (
        <span key={label} className="crumb">
          {i > 0 && <span aria-hidden="true">/</span>}
          {to ? <Link to={to}>{label}</Link> : <span aria-current="page">{label}</span>}
        </span>
      ))}
    </nav>
  )
}

export function PageHead({ title, lead, crumbs, dark = false, children }: { title: string; lead?: string; crumbs: [string, string?][]; dark?: boolean; children?: ReactNode }) {
  return (
    <section className={`page-head${dark ? ' page-head-dark' : ''}`}>
      <div className="wrap">
        <Crumbs items={crumbs} light={dark} />
        <h1 className={`h1${dark ? ' h-light' : ''}`}>{title}</h1>
        {lead && <p className={dark ? 'lead-dim' : 'lead'}>{lead}</p>}
        {children}
      </div>
    </section>
  )
}

/**
 * The product index. Each row shows the product cut out of its photo. On a mouse, hovering a
 * row heats its steel from the cut end, stretches the name as if forged wider, and a large
 * picture of the product follows the pointer, tilting with its speed. Each new product comes
 * in glowing and cools to steel.
 */
export function ProductRows() {
  const [active, setActive] = useState<number | null>(null)
  const [float, setFloat] = useState(false)
  const reduce = useReducedMotion()
  const wrap = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 320, damping: 30, mass: 0.6 })
  const sy = useSpring(y, { stiffness: 320, damping: 30, mass: 0.6 })
  const rotate = useTransform(useVelocity(sx), [-1800, 0, 1800], [-16, 0, 16], { clamp: true })

  useEffect(() => {
    setFloat(!reduce && window.matchMedia('(hover: hover) and (pointer: fine)').matches)
  }, [reduce])

  const move = (e: RPointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    x.set(e.clientX - r.left)
    y.set(e.clientY - r.top)
  }

  return (
    <div className="prow-wrap" ref={wrap} onPointerMove={float ? move : undefined} onPointerLeave={() => setActive(null)}>
      <div className="prow-head" aria-hidden="true"><span /><span>Product</span><span>Size range</span><span>Grades</span><span /></div>
      <ul className="prows">
        {PRODUCTS.map((p, k) => (
          <li key={p.slug} style={{ '--i': k } as CSSProperties}>
            <Link
              className={cn('prow', active === k && 'is-hot')}
              to={`/products/${p.slug}`}
              onPointerEnter={(e) => { if (float && active === null) { move(e); sx.jump(x.get()); sy.jump(y.get()) } setActive(k) }}
              onFocus={() => setActive(k)}
              onBlur={() => setActive(null)}
            >
              <span className="prow-pic"><ProductShot slug={p.slug} /></span>
              <span className="prow-main">
                <span className="prow-name">{p.name}</span>
                <span className="prow-short">{p.short}</span>
              </span>
              <span className="prow-size num">{p.range}</span>
              <span className="prow-grade">{p.grades}</span>
              <span className="prow-go"><Arrow /></span>
            </Link>
          </li>
        ))}
      </ul>
      {float && (
        <motion.div className={cn('prow-float', active !== null && 'on')} style={{ x: sx, y: sy, rotate }} aria-hidden="true">
          {PRODUCTS.map((p, k) => (
            <ProductShot key={p.slug} slug={p.slug} large className={cn('prow-big', active === k && 'is-quench')} />
          ))}
        </motion.div>
      )}
    </div>
  )
}

export function Cta() {
  const nav = useNavigate()
  const [product, setProduct] = useState(PRODUCTS[0].name)
  const slug = PRODUCTS.find((p) => p.name === product)?.slug ?? PRODUCTS[0].slug
  return (
    <section className="cta" aria-labelledby="cta-h">
      <Embers />
      <div className="wrap cta-grid">
        <div>
          <h2 id="cta-h" className="cta-h">Tell us the section, size and tonnage.</h2>
          <p className="lead-dim">Our sales team in Rajkot replies with availability, grade options and a price.</p>
        </div>
        <div className="cta-side">
        <div className="cta-shot" aria-hidden="true"><ProductShot key={slug} slug={slug} large className="is-quench" /></div>
        <form className="quick" onSubmit={(e) => { e.preventDefault(); nav(`/enquiry?product=${encodeURIComponent(product)}`) }}>
          <label htmlFor="q-product">Product</label>
          <div className="quick-row">
            <select id="q-product" value={product} onChange={(e) => setProduct(e.target.value)}>
              {PRODUCTS.map((p) => <option key={p.slug}>{p.name}</option>)}
            </select>
            <button className="btn btn-heat" type="submit">Start a quote</button>
          </div>
          <p className="quick-alt">Or call <a className="num" href={CONTACT.phoneHref}>{CONTACT.phone}</a> or <a href={CONTACT.wa} target="_blank" rel="noopener noreferrer">message on WhatsApp</a>.</p>
        </form>
        </div>
      </div>
    </section>
  )
}

/** CSS-only embers rising off the horizon glow. */
function Embers() {
  const [items] = useState(() => Array.from({ length: 26 }, () => ({
    left: Math.random() * 100, delay: Math.random() * 8, dur: 5 + Math.random() * 6, size: 2 + Math.random() * 3, drift: (Math.random() - 0.5) * 120,
  })))
  return (
    <div className="embers" aria-hidden="true">
      {items.map((e, i) => (
        <i key={i} style={{ left: `${e.left}%`, width: e.size, height: e.size, animationDelay: `${e.delay}s`, animationDuration: `${e.dur}s`, ['--drift' as string]: `${e.drift}px` }} />
      ))}
    </div>
  )
}

export function Lightbox({ src, caption, onClose }: { src: string; caption: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={caption} onClick={(e) => e.target === e.currentTarget && onClose()} data-lenis-prevent>
      <button className="lb-close" type="button" aria-label="Close photo" onClick={onClose} autoFocus>×</button>
      <figure><img src={src} alt={caption} /><figcaption>{caption}</figcaption></figure>
    </div>
  )
}

export function MoreLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="link" to={to}>{children} <Arrow /></Link>
}

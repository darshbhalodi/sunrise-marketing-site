import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useMotionValueEvent, useReducedMotion, useScroll, useSpring } from 'motion/react'
import { PRODUCTS, STEPS } from '@/data/site'
import { Crumbs, Cta } from '@/components/Sections'
import { PourText, usePointerVars } from '@/components/Forge'
import { ProductShot } from '@/components/ProductShot'
import { tempAt } from '@/components/RollingMill'
import { useMedia, useTitle } from '@/lib/hooks'
import { cn, fmtTemp, tempColor } from '@/lib/heat'
import '@/styles/about.css'
import '@/styles/process.css'

export function Process() {
  useTitle('Our process | Sunrise Multi Steel')
  return (
    <>
      <ProcessHero />
      <HeatRun />
      <LeavesTheYard />
      <Cta />
    </>
  )
}

function ProcessHero() {
  const ref = usePointerVars<HTMLElement>()
  return (
    <section className="ab-hero pr-hero" ref={ref}>
      <div className="ab-hero-heat" aria-hidden="true" />
      <div className="wrap ab-hero-in">
        <Crumbs items={[['Home', '/'], ['Process']]} light />
        <PourText className="ab-title pr-title" lines={['In at one gate.', 'Out the other.']} delay={0.15} />
        <div className="ab-hero-foot">
          <p className="lead-dim">
            Seven stages on one site near Wankaner. Scroll down and follow a single heat from the test furnace
            to the dispatch yard, and watch it cool on the way.
          </p>
          <a className="pr-down" href="#run">Follow the heat</a>
        </div>
      </div>
    </section>
  )
}

const ForgeRun = lazy(() => import('@/components/stage/ForgeRun'))
const hasWebGL = () => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/**
 * One heat, scroll by scroll. A pinned 3D melt shop follows the heat from the scrap pile to the
 * cooling bed while the stage cards scroll over it; a readout tracks the temperature.
 */
function HeatRun() {
  const track = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: track, offset: ['start 0.5', 'end 0.5'] })
  const run = useSpring(scrollYProgress, { stiffness: 90, damping: 26, mass: 0.5 })
  const still = !!useReducedMotion()
  const low = useMedia('(max-width: 900px)')
  const [gl] = useState(hasWebGL)
  const [active, setActive] = useState(false)
  const [st, setSt] = useState({ temp: STEPS[0].temp, i: 0 })
  useEffect(() => {
    const el = track.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useMotionValueEvent(run, 'change', (v) => {
    const f = Math.max(0, Math.min(1, v)) * STEPS.length
    // centre each stage on its own temperature, so the readout matches the card in view
    const temp = tempAt(Math.max(0, Math.min(1, (f - 0.5) / (STEPS.length - 1))))
    const i = Math.min(STEPS.length - 1, Math.floor(f))
    // only re-render when the shown value (rounded to 5 °C) or the stage changes
    setSt((s) => (Math.round(s.temp / 5) !== Math.round(temp / 5) || s.i !== i ? { temp, i } : s))
  })
  const glow = Math.max(0, Math.min(1, (st.temp - 400) / 1200))

  return (
    <section id="run" className="run" aria-labelledby="run-h" style={{ '--c': tempColor(st.temp), '--g': glow } as CSSProperties}>
      <div className="wrap run-head">
        <h2 id="run-h" className="h2 h-light">One heat, start to finish</h2>
        <p className="lead-dim">Scrap and sponge iron come in at one gate. Finished bars and sections leave from the other.</p>
      </div>
      <div className="run-track" ref={track}>
        <div className="run-stage">
          {gl && (
            <Suspense fallback={null}>
              <ForgeRun progress={run} still={still} low={low} active={active} />
            </Suspense>
          )}
          <div className="run-hud" aria-hidden="true">
            <p className="core-stage num">{st.i + 1}<small>/{STEPS.length}</small></p>
            <p className="core-temp num">{fmtTemp(st.temp)}<small>°C</small></p>
            <p className="core-where">{STEPS[st.i].where}</p>
            <span className="core-gauge"><i style={{ transform: `scaleX(${Math.min(1, st.temp / 1650)})` }} /></span>
          </div>
        </div>
        <ol className="wrap run-steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className={cn('run-step', i === st.i && 'is-on', i < st.i && 'is-past')} style={{ '--sc': tempColor(s.temp) } as CSSProperties}>
              <div className="run-card">
                <span className="run-n num" aria-hidden="true">{i + 1}</span>
                <h3 className="run-t">{s.title}</h3>
                <p className="run-meta">{s.where}, about <span className="num">{fmtTemp(s.temp)} °C</span></p>
                <p className="run-d">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="wrap fine run-fine">
        The animation is a simplified model of the process. Temperatures are typical values for each stage; only the rolling
        figure comes from our plant records.
      </p>
    </section>
  )
}

function LeavesTheYard() {
  return (
    <section className="sec sec-zinc yard" aria-labelledby="yard-h">
      <div className="wrap">
        <div className="sec-head">
          <h2 id="yard-h" className="h2">What leaves the yard</h2>
          <p className="lead">Seven products, every one of them started as a billet from our own caster. Open one for sizes and grades.</p>
        </div>
        <ul className="yard-grid">
          {PRODUCTS.map((p) => (
            <li key={p.slug}>
              <Link className="yard-item heats" to={`/products/${p.slug}`}>
                <ProductShot slug={p.slug} className="yard-shot" />
                <span className="yard-name">{p.name}</span>
                <span className="yard-range">{p.range}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

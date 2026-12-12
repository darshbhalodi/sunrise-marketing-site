import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { motion, useMotionValueEvent, useScroll, useSpring } from 'motion/react'
import { STEPS } from '@/data/site'
import { Crumbs, Cta } from '@/components/Sections'
import { Arrow } from '@/components/Profile'
import { HeatWords, PourText, usePointerVars } from '@/components/Forge'
import { cn } from '@/lib/heat'
import { useTitle } from '@/lib/hooks'
import '@/styles/about.css'

/** Drop the portrait at this path to show it; until then a stamped monogram stands in. */
const PORTRAIT = '/img/md-sanjay-pan.jpg'

export default function MdDesk() {
  useTitle("From the MD's desk | Sunrise Multi Steel")
  return (
    <>
      <MdHero />
      <Bio />
      <EveryStage />
      <Qualities />
      <section className="sec sec-tight md-next">
        <div className="wrap md-next-in">
          <p className="lead">Read how the company he founded melts, casts and rolls its steel.</p>
          <div className="md-next-links">
            <Link className="btn btn-line" to="/about">About the company <Arrow /></Link>
            <Link className="btn btn-line" to="/process">Our process <Arrow /></Link>
          </div>
        </div>
      </section>
      <Cta />
    </>
  )
}

function MdHero() {
  return (
    <section className="md-hero">
      <div className="ab-hero-heat" aria-hidden="true" />
      <div className="wrap md-hero-in">
        <div className="md-hero-copy">
          <Crumbs items={[['Home', '/'], ['About', '/about'], ["MD's desk"]]} light />
          <p className="md-hero-k">From the MD's desk</p>
          <WeldName lines={['Sanjay', 'V. Pan']} />
          <p className="lead-dim">Founder and Managing Director of Sunrise Multi Steel, with more than two decades in the steel industry.</p>
        </div>
        <Portrait />
      </div>
    </section>
  )
}

/**
 * The name drawn as a weld bead: a hot orange line traces every letter, then the
 * letters fill in and cool to steel. The SVG viewBox is fitted to the set text so
 * it scales with the column.
 */
function WeldName({ lines }: { lines: string[] }) {
  const svg = useRef<SVGSVGElement>(null)
  const [box, setBox] = useState('0 0 900 300')
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    let live = true
    const fit = () => {
      const g = svg.current?.querySelector('g')
      if (!g || !live) return
      const b = g.getBBox()
      setBox(`${b.x - 6} ${b.y - 6} ${b.width + 12} ${b.height + 12}`)
      setReady(true)
    }
    fit()
    document.fonts?.ready.then(fit)
    return () => { live = false }
  }, [])
  return (
    <h1 className="weld" aria-label={lines.join(' ')}>
      <svg ref={svg} viewBox={box} className={cn('weld-svg', ready && 'is-welding')} aria-hidden="true">
        <g>
          {lines.map((l, i) => (
            <text key={i} x="0" y={i * 168 + 150} className="weld-t" style={{ '--d': `${0.3 + i * 0.9}s` } as CSSProperties}>{l}</text>
          ))}
        </g>
      </svg>
    </h1>
  )
}

/**
 * The portrait in cool steel greys. On a mouse, the area around the pointer warms back
 * to full colour, like a thermal camera.
 */
export function Portrait() {
  const ref = usePointerVars<HTMLElement>()
  const [ok, setOk] = useState(true)
  return (
    <figure ref={ref} className={cn('md-portrait', !ok && 'is-mono')}>
      {ok ? (
        <>
          <img className="md-cold" src={PORTRAIT} alt="Sanjay V. Pan, Managing Director" width={622} height={626} onError={() => setOk(false)} />
          <img className="md-warm" src={PORTRAIT} alt="" aria-hidden="true" width={622} height={626} />
        </>
      ) : (
        <span className="md-mono" aria-hidden="true"><b>SP</b></span>
      )}
      <figcaption>Sanjay V. Pan<span>Founder and Managing Director</span></figcaption>
    </figure>
  )
}

function Bio() {
  return (
    <section className="sec md-bio" aria-label="About Sanjay V. Pan">
      <div className="wrap md-bio-in">
        <HeatWords className="md-bio-lead" text="Mr. Sanjay V. Pan founded Sunrise Multi Steel and has led it as Managing Director through more than two decades in the steel industry." />
        <div className="md-bio-cols">
          <p>His sense for the business and his habit of planning ahead have carried the company through changing markets, and kept it growing and well regarded in the industry.</p>
          <p>He expects the business to be run with integrity, openly and accountably. Customers, suppliers and employees deal with a company that stands behind its word.</p>
        </div>
      </div>
    </section>
  )
}

/** A hot line runs across the seven stages of the plant as the section scrolls past. */
function EveryStage() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.75', 'end 0.55'] })
  const run = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 })
  const [lit, setLit] = useState(-1)
  useMotionValueEvent(run, 'change', (v) => setLit(Math.min(STEPS.length - 1, Math.floor(v * STEPS.length * 1.02))))
  return (
    <section ref={ref} className="sec stages" aria-labelledby="stages-h">
      <div className="wrap">
        <div className="stages-head">
          <h2 id="stages-h" className="h2 h-light">From procurement to production</h2>
          <p className="lead-dim">His attention to detail runs through every stage of the plant. It is what keeps our quality the same from one order to the next.</p>
        </div>
        <ol className="stage-track" style={{ '--n': STEPS.length } as CSSProperties}>
          <motion.span className="stage-run" style={{ '--run': run } as unknown as CSSProperties} aria-hidden="true" />
          {STEPS.map((s, i) => (
            <li key={s.title} className={cn('stage-pt', i <= lit && 'is-lit', i === lit && 'is-now')}>
              <span className="stage-dot" aria-hidden="true" />
              <strong>{s.title}</strong>
              <small>{s.where}</small>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

const QUALITIES = [
  { word: 'Foresight', text: 'Planning ahead and investing in the plant has steered the company through changing markets and kept it growing.' },
  { word: 'Detail', text: 'Care over every step, from what we buy to what we dispatch, is what upholds our name for quality.' },
  { word: 'Integrity', text: 'Honest dealing and clear accountability, so everyone who works with Sunrise knows where they stand.' },
]

function Qualities() {
  return (
    <section className="sec sec-zinc quals" aria-labelledby="quals-h">
      <div className="wrap">
        <h2 id="quals-h" className="h3 quals-h">What he brings to the plant</h2>
        <ul className="quals-list">
          {QUALITIES.map((q) => (
            <li key={q.word}>
              <PourText as="p" inView className="quals-word" lines={[q.word]} />
              <p className="quals-text">{q.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import { animate, useInView, useMotionValueEvent, useScroll, useTransform, motion, type MotionValue } from 'motion/react'
import { CONTACT } from '@/data/site'
import { Crumbs, Cta } from '@/components/Sections'
import { Arrow } from '@/components/Profile'
import { HeatWords, PourText, Stamp, usePointerVars } from '@/components/Forge'
import { useCinematic, useMedia, useTitle } from '@/lib/hooks'
import { cn } from '@/lib/heat'
import '@/styles/about.css'

export default function About() {
  useTitle('About | Sunrise Multi Steel')
  return (
    <>
      <AboutHero />
      <Figures />
      <DayAtMill />
      <Composition />
      <Purpose />
      <Seals />
      <LedBy />
      <Cta />
    </>
  )
}

function AboutHero() {
  const ref = usePointerVars<HTMLElement>()
  return (
    <section className="ab-hero" ref={ref}>
      <div className="ab-hero-heat" aria-hidden="true" />
      <div className="wrap ab-hero-in">
        <Crumbs items={[['Home', '/'], ['About']]} light />
        <PourText className="ab-title" lines={['We melt it.', 'We cast it.', 'We roll it.']} delay={0.25} />
        <div className="ab-hero-foot">
          <p className="lead-dim">
            Sunrise Multi Steel Pvt. Ltd. makes steel from start to finish on one site. Sponge iron goes into our
            furnaces, billets come off our own caster, and our mill rolls them into bars, angles, channels and I beams.
          </p>
          <dl className="ab-places">
            <div><dt>Plant</dt><dd>Garida, Wankaner, Morbi</dd></div>
            <div><dt>Sales office</dt><dd>PAN Empire, Rajkot</dd></div>
          </dl>
        </div>
      </div>
    </section>
  )
}

function Figures() {
  return (
    <section className="sec ab-figs" aria-labelledby="figs-h">
      <div className="wrap">
        <div className="ab-figs-head">
          <h2 id="figs-h" className="h2">Stamped on every billet end</h2>
          <p className="lead">Mills punch a heat number into the end of each billet so it can be traced. These are ours, at plant scale.</p>
        </div>
        <div className="ab-stamps">
          <Stamp big="1.4" unit="lakh t" delay={0}><p><strong>Billets a year</strong>1,40,000 tonnes of casting capacity</p></Stamp>
          <Stamp big="500" unit="t" delay={0.12}><p><strong>Every day</strong>Tonnes of steel the plant can make in a day</p></Stamp>
          <Stamp big="300+" unit="people" delay={0.24}><p><strong>On our team</strong>Metallurgists, engineers, operators and staff</p></Stamp>
          <Stamp big="60k" unit="m²" delay={0.36}><p><strong>Built up</strong>Square metres of sheds, mill and yard at Garida</p></Stamp>
        </div>
      </div>
    </section>
  )
}

/* ---------- A day at the mill: one square per billet ---------- */

const BILLETS = 314 // 500 t / (0.13 m × 0.13 m × 12 m × 7.85 t/m³) ≈ 314
const PER = 500 / BILLETS
type Draw = (p: number) => void

function DayAtMill() {
  const cinematic = useCinematic()
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const sec = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: sec, offset: cinematic ? ['start start', 'end end'] : ['start end', 'end start'] })
  const auto = useRef({ v: reduced ? 1 : 0 })
  const seen = useInView(sec, { once: true, amount: 0.35 })
  const progress = useRef(0)
  const subs = useRef(new Set<Draw>())
  const draw = useRef<Draw>((p) => subs.current.forEach((f) => f(p)))

  // narrow screens and reduced motion: play once when it comes into view
  useEffect(() => {
    if (cinematic) return
    if (reduced) { draw.current(1); return }
    if (!seen) return
    const a = animate(0, 1, { duration: 4.2, ease: [0.4, 0, 0.2, 1], onUpdate: (v) => { auto.current.v = v; draw.current(v) } })
    return () => a.stop()
  }, [cinematic, reduced, seen])

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    if (!cinematic) return
    const p = Math.min(1, Math.max(0, (v - 0.04) / 0.9))
    progress.current = p
    draw.current(p)
  })

  return (
    <section ref={sec} className={cn('day', cinematic && 'day-pin')} aria-labelledby="day-h">
      <div className="day-stick">
        <div className="wrap day-grid">
          <div className="day-copy">
            <h2 id="day-h" className="h2 h-light">500 tonnes in a day</h2>
            <p className="lead-dim">
              Cast as 130 mm billets cut to 12 m, a full day at Garida comes to about {BILLETS} billets, one roughly
              every four and a half minutes. {cinematic ? 'Scroll to run the clock.' : ''}
            </p>
            <DayReadout subs={subs} />
          </div>
          <BilletField subs={subs} initial={cinematic ? progress.current : auto.current.v} />
        </div>
      </div>
    </section>
  )
}

/** Clock and counters. Registers itself into the shared draw callback so text never re-renders React. */
function DayReadout({ subs }: { subs: RefObject<Set<Draw>> }) {
  const clock = useRef<HTMLSpanElement>(null)
  const count = useRef<HTMLSpanElement>(null)
  const tons = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const set = subs.current
    const f: Draw = (p) => {
      const mins = Math.round(p * 1440)
      const h = Math.floor(mins / 60), m = mins % 60
      if (clock.current) clock.current.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      const n = Math.floor(p * BILLETS)
      if (count.current) count.current.textContent = String(n)
      if (tons.current) tons.current.textContent = String(Math.round(n * PER))
    }
    set.add(f)
    return () => { set.delete(f) }
  }, [subs])
  return (
    <dl className="day-read num" aria-hidden="true">
      <div className="day-clock"><dt>Time of day</dt><dd><span ref={clock}>00:00</span></dd></div>
      <div><dt>Billets cast</dt><dd><span ref={count}>0</span></dd></div>
      <div><dt>Tonnes</dt><dd><span ref={tons}>0</span></dd></div>
    </dl>
  )
}

function BilletField({ subs, initial }: { subs: RefObject<Set<Draw>>; initial: number }) {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = cv.current!
    const ctx = c.getContext('2d')!
    let W = 0, H = 0, cols = 0, cell = 0, ox = 0, oy = 0, last = initial
    const size = () => {
      const r = c.getBoundingClientRect()
      const dpr = Math.min(devicePixelRatio || 1, 2)
      W = r.width; H = r.height
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cols = Math.max(8, Math.round(Math.sqrt(BILLETS * W / H)))
      const rows = Math.ceil(BILLETS / cols)
      cell = Math.min(W / cols, H / rows)
      ox = (W - cell * cols) / 2; oy = (H - cell * rows) / 2
      paint(last)
    }
    const paint = (p: number) => {
      last = p
      ctx.clearRect(0, 0, W, H)
      const f = p * BILLETS
      const g = Math.max(1, cell * 0.14)
      const s = cell - g
      for (let i = 0; i < BILLETS; i++) {
        // fill from the bottom row up, like a stack in the yard
        const col = i % cols, row = Math.floor(i / cols)
        const x = ox + col * cell + g / 2
        const y = oy + (Math.ceil(BILLETS / cols) - 1 - row) * cell + g / 2
        const age = f - i
        if (age <= 0) {
          ctx.strokeStyle = 'rgba(236, 238, 237, .09)'
          ctx.lineWidth = 1
          ctx.strokeRect(x + .5, y + .5, s - 1, s - 1)
          continue
        }
        const a = Math.min(1, age)
        const heat = Math.max(0, 1 - age / 22)
        // cooled steel: sawn face with a light top-left edge
        ctx.globalAlpha = a
        const gr = ctx.createLinearGradient(x, y, x + s, y + s)
        gr.addColorStop(0, '#8C979C'); gr.addColorStop(1, '#4F595E')
        ctx.fillStyle = gr
        ctx.fillRect(x, y, s, s)
        if (heat > 0) {
          const r = Math.round(255), gg = Math.round(120 + 120 * heat * heat), b = Math.round(20 + 180 * heat ** 4)
          ctx.globalAlpha = a * Math.min(1, heat * 1.4)
          ctx.shadowColor = `rgba(245, 150, 18, ${heat})`
          ctx.shadowBlur = cell * 0.9 * heat
          ctx.fillStyle = `rgb(${r}, ${gg}, ${b})`
          ctx.fillRect(x, y, s, s)
          ctx.shadowBlur = 0
        }
        ctx.globalAlpha = 1
      }
    }
    const set = subs.current
    set.add(paint)
    const ro = new ResizeObserver(size)
    ro.observe(c)
    size()
    return () => { ro.disconnect(); set.delete(paint) }
  }, [subs, initial])
  return <canvas ref={cv} className="day-field" aria-hidden="true" />
}

/* ---------- Values as the elements in the alloy ---------- */

const ELEMENTS = [
  { sym: 'Fe', name: 'Steel', text: 'The base of everything we do: billets from our own melt, rolled at our own mill into bars and sections.' },
  { sym: 'Bb', name: 'Believe in business', text: 'The quality, strength and ductility of our bars is what gives us an edge over our competitors.' },
  { sym: 'Ow', name: 'Extreme ownership', text: 'We take responsibility for the environmental impact of our operations, with a long-term plan to address it.' },
  { sym: 'Su', name: 'Sustainability', text: 'A steady push towards products that are safe for the people who use them.' },
  { sym: 'Ld', name: 'Leadership', text: 'We give our leaders the skills and knowledge they need to see plans through on the floor.' },
  { sym: 'Pl', name: 'Planning', text: 'We build processes that see problems coming, so the business stays resilient when markets shift.' },
  { sym: 'Ex', name: 'Strive for excellence', text: 'We adopt the latest technology that makes our products and our plant more efficient.' },
  { sym: 'Tr', name: 'Transparency', text: 'We are open with our stakeholders about the strategic decisions we take.' },
]

function Composition() {
  const [pick, setPick] = useState(0)
  const el = ELEMENTS[pick]
  return (
    <section className="sec sec-zinc comp" aria-labelledby="comp-h">
      <div className="wrap">
        <div className="comp-head">
          <h2 id="comp-h" className="h2">What Sunrise is made of</h2>
          <p className="lead">Steel is iron plus a few carefully measured elements. So is a company. Pick one to read it.</p>
        </div>
        <div className="comp-grid">
          <div className="comp-table" role="group" aria-label="Our values">
            {ELEMENTS.map((e, i) => (
              <button key={e.sym} type="button" className={cn('comp-el', i === 0 && 'comp-fe', i === pick && 'is-hot')}
                aria-pressed={i === pick} onClick={() => setPick(i)} onMouseEnter={() => setPick(i)}>
                <b>{e.sym}</b><span>{e.name}</span>
              </button>
            ))}
          </div>
          <div className="comp-read" aria-live="polite">
            <motion.div key={pick} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
              <p className="comp-sym" aria-hidden="true">{el.sym}</p>
              <h3 className="comp-name">{el.name}</h3>
              <p className="comp-text">{el.text}</p>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Purpose() {
  return (
    <section className="sec ab-purpose" aria-label="Mission and vision">
      <div className="wrap ab-purpose-in">
        <div className="ab-purpose-row">
          <h2 className="ab-purpose-k">Our mission</h2>
          <HeatWords text="Deliver quality steel to the world through innovation and integrity, go beyond what our customers expect, and treat people and the planet with respect." />
        </div>
        <div className="ab-purpose-row">
          <h2 className="ab-purpose-k">Where we're headed</h2>
          <HeatWords text="To be a global name in steel making, known for quality, new ideas and customers who come back, growing in a way that lasts and builds long-term value." />
        </div>
      </div>
    </section>
  )
}

function Seals() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const spin = useTransform(scrollYProgress, [0, 1], [-70, 70])
  const back = useTransform(spin, (v) => -v)
  return (
    <section ref={ref} className="sec seals" aria-labelledby="seals-h">
      <div className="wrap seals-in">
        <div>
          <h2 id="seals-h" className="h2 h-light">Certified and recognised</h2>
          <p className="lead-dim">Our quality management is ISO certified, and we hold Star Export House status for our export record.</p>
        </div>
        <div className="seals-row">
          <Seal id="s-iso" ring="Quality management ✦ ISO certified ✦ Sunrise Multi Steel ✦" rotate={spin} label="ISO certified">
            <tspan className="seal-big" x="100" y="112">ISO</tspan>
          </Seal>
          <Seal id="s-star" ring="Star Export House ✦ Sunrise Multi Steel Pvt. Ltd. ✦" rotate={back} label="Star Export House">
            <tspan className="seal-star" x="100" y="96">★</tspan>
            <tspan className="seal-mid" x="100" y="124">Export House</tspan>
          </Seal>
        </div>
      </div>
    </section>
  )
}

function Seal({ id, ring, rotate, label, children }: { id: string; ring: string; rotate: MotionValue<number>; label: string; children: ReactNode }) {
  return (
    <figure className="seal" role="img" aria-label={label}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <defs><path id={id} d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" /></defs>
        <circle cx="100" cy="100" r="96" className="seal-rim" />
        <circle cx="100" cy="100" r="62" className="seal-in" />
        <motion.g style={{ rotate, originX: '100px', originY: '100px' }}>
          <text className="seal-ring"><textPath href={`#${id}`} textLength={486} lengthAdjust="spacing">{ring}</textPath></text>
        </motion.g>
        <text textAnchor="middle">{children}</text>
      </svg>
    </figure>
  )
}

function LedBy() {
  return (
    <section className="sec sec-tight ab-led" aria-labelledby="led-h">
      <div className="wrap ab-led-in">
        <p className="ab-led-k">Led by its founder</p>
        <PourText as="h2" id="led-h" inView className="ab-led-name" lines={['Sanjay V. Pan']} />
        <p className="lead">Managing Director, with more than two decades in the steel industry. His attention to detail runs from how raw material is bought to how every heat is cast and rolled.</p>
        <Link className="btn btn-line" to="/md-desk">Read the MD's desk <Arrow /></Link>
        <p className="ab-led-alt">Or reach the Rajkot office on <a className="num" href={CONTACT.phoneHref}>{CONTACT.phone}</a>.</p>
      </div>
    </section>
  )
}

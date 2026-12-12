import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { GALLERY, PRODUCTS } from '@/data/site'
import { SteelSparks } from '@/components/SteelSparks'
import { HotText } from '@/components/HotText'
import { RollingMill, MillList } from '@/components/RollingMill'
import { Cta, Lightbox, MoreLink, ProductRows } from '@/components/Sections'
import { HeatWords } from '@/components/Forge'
import { Portrait } from '@/pages/MdDesk'
import { useCinematic, useMedia, useTitle } from '@/lib/hooks'
import { cn } from '@/lib/heat'
import '@/styles/about.css'

function Hero() {
  const [i, setI] = useState(0)
  const [auto, setAuto] = useState(true)
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const p = PRODUCTS[i]
  // hold the product while someone is grinding or striking it
  const engaged = useRef(0)

  useEffect(() => {
    if (!auto || reduced) return
    const id = window.setInterval(() => {
      if (performance.now() - engaged.current > 4000) setI((n) => (n + 1) % PRODUCTS.length)
    }, 5600)
    return () => window.clearInterval(id)
  }, [auto, reduced])

  return (
    <section className="hero hero-molten" aria-labelledby="hero-h">
      <div className="hero-bg" aria-hidden="true" />
      <SteelSparks shape={p.slug} onEngage={() => { engaged.current = performance.now() }} />
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <HotText id="hero-h" className="hero-h" lines={['From melt', 'to mill,', 'under one roof.']} delay={0.15} />
          <p className="hero-lead rise-in" style={{ animationDelay: '.9s' }}>
            Sunrise Multi Steel casts billets and rolls them into bars, angles, channels and I beams at our plant near Wankaner, Gujarat. MS and EN8D grades, tested in our own lab.
          </p>
          <div className="hero-actions rise-in" style={{ animationDelay: '1.05s' }}>
            <Link className="btn btn-heat" to="/enquiry">Request a quote</Link>
            <a className="btn btn-ghost" href="#products">See sizes and grades</a>
          </div>
        </div>
        <div className="hero-pick rise-in" style={{ animationDelay: '1.3s' }}>
          <p className="pick-now" aria-live="polite">
            <span className="pick-name">{p.one}</span>
            <span className="pick-size num">{p.range}</span>
            <Link className="pick-link" to={`/products/${p.slug}`}>View {p.name.toLowerCase()}</Link>
          </p>
          <p className="pick-hint" aria-hidden="true">
            <span className="hint-mouse">Run your cursor over the steel to grind it. Click to strike it.</span>
            <span className="hint-touch">Drag across the steel to grind it. Tap to strike it.</span>
          </p>
          <ul className="picks" aria-label="Show a product">
            {PRODUCTS.map((q, k) => (
              <li key={q.slug}>
                <button type="button" aria-pressed={k === i} onClick={() => { setAuto(false); setI(k) }}>{q.name}</button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="wrap">
        <dl className="facts rise-in" style={{ animationDelay: '1.45s' }}>
          <div><dt>Billet capacity</dt><dd><span className="num">1.4 lakh</span> tonnes a year</dd></div>
          <div><dt>Product lines</dt><dd><span className="num">7</span> billets, bars and sections</dd></div>
          <div><dt>Rolling temperature</dt><dd>about <span className="num">1,000 °C</span></dd></div>
          <div><dt>Section tolerance</dt><dd>under <span className="num">0.01%</span> on billets</dd></div>
        </dl>
      </div>
    </section>
  )
}

export default function Home() {
  useTitle('Sunrise Multi Steel | Billets, bars and structural steel from Gujarat')
  const cinematic = useCinematic()
  const [shot, setShot] = useState<null | (typeof GALLERY)[number]>(null)

  return (
    <>
      <Hero />

      <section className="sec" id="products" aria-labelledby="prod-h">
        <div className="wrap">
          <div className="sec-head">
            <h2 id="prod-h" className="h2">Seven profiles from one plant</h2>
            <p className="lead">Every bar and section starts as a billet from our own caster. Pick a product for full specifications and to request a quote at a particular size.</p>
          </div>
          <ProductRows />
          <p className="fine">Sizes and grades as listed on our current catalogue. Other sizes on request.</p>
        </div>
      </section>

      {cinematic ? <RollingMill /> : <MillList />}

      <Quality />
      <Facility onOpen={setShot} />
      <FromTheMd />

      <Cta />
      {shot && <Lightbox src={shot.src} caption={shot.caption} onClose={() => setShot(null)} />}
    </>
  )
}

const CHECKS = [
  { k: 'chem', t: 'Chemistry', d: 'Spectrometer analysis of raw material and every heat for carbon, sulphur, phosphorus and alloying elements.' },
  { k: 'mech', t: 'Mechanical properties', d: 'Tensile strength and ductility checks on samples from finished lots.' },
  { k: 'dim', t: 'Dimensions', d: 'Billet sections held under 0.01% variation by imported mould tubes.' },
  { k: 'grade', t: 'Grade', d: 'MS and EN8D produced to grade, with test reports available on request.' },
] as const

// Schematic peaks only: the heights are for show, not readings.
const PEAKS = [{ s: 'C', x: 62, h: 118 }, { s: 'Si', x: 122, h: 66 }, { s: 'Mn', x: 186, h: 146 }, { s: 'P', x: 248, h: 40 }, { s: 'S', x: 300, h: 52 }, { s: 'Fe', x: 352, h: 182 }]
const peak = (x: number, h: number) => `M${x - 13} 222 C${x - 4} 222 ${x - 3} ${222 - h} ${x} ${222 - h} C${x + 3} ${222 - h} ${x + 4} 222 ${x + 13} 222`
const NOISE = 'M12 222 ' + Array.from({ length: 76 }, (_, i) => `L${12 + i * 5} ${222 - Math.abs(Math.sin(i * 1.7) * 3 + Math.sin(i * .6) * 2)}`).join(' ')
const CURVE = 'M34 228 L112 96 Q118 88 125 97 L142 95 C190 62 246 52 280 60 C310 68 330 88 346 116'

/** The lab as an instrument screen: each check shows what it measures. */
function Quality() {
  const [pick, setPick] = useState(0)
  const c = CHECKS[pick]
  return (
    <section className="sec sec-zinc lab" id="quality" aria-labelledby="q-h">
      <div className="wrap lab-grid">
        <div className="lab-screen" aria-hidden="true">
          <div className="lab-bar"><span className="lab-rec" />{c.t}<span className="lab-site">In-house lab, Wankaner</span></div>
          <div key={c.k} className={`lab-view lab-${c.k}`}>
            {c.k === 'chem' && (
              <svg viewBox="0 0 400 260">
                <path className="chem-noise" d={NOISE} />
                {PEAKS.map((p) => (
                  <g key={p.s} className="chem-p" style={{ '--x': p.x / 400 } as CSSProperties}>
                    <path d={peak(p.x, p.h)} />
                    <text x={p.x} y={208 - p.h}>{p.s}</text>
                  </g>
                ))}
                <rect className="chem-scan" x="0" y="20" width="3" height="206" />
              </svg>
            )}
            {c.k === 'mech' && (
              <svg viewBox="0 0 400 260">
                <rect className="mech-bar" x="120" y="16" width="160" height="16" rx="3" />
                <path className="mech-axis" d="M34 30 V228 H370" />
                <text className="mech-ax" x="40" y="44">Load</text>
                <text className="mech-ax" x="364" y="246" textAnchor="end">Extension</text>
                <path className="mech-curve" d={CURVE} pathLength={1} />
                <g className="mech-tag" style={{ '--t': '.7s' } as CSSProperties}><circle cx="118" cy="90" r="4" /><text x="96" y="78">Yield</text></g>
                <g className="mech-tag" style={{ '--t': '1.9s' } as CSSProperties}><circle cx="346" cy="116" r="4" /><text x="326" y="140">Break</text></g>
              </svg>
            )}
            {c.k === 'dim' && (
              <svg viewBox="0 0 400 260">
                <rect className="dim-billet" x="140" y="70" width="120" height="120" rx="4" />
                <path className="dim-line" d="M140 52 H260 M140 46 V58 M260 46 V58 M278 70 V190 M272 70 H284 M272 190 H284" />
                <rect className="dim-jaw dim-jaw-l" x="104" y="60" width="10" height="140" />
                <rect className="dim-jaw dim-jaw-r" x="286" y="60" width="10" height="140" />
                <text className="dim-read" x="200" y="232">Section variation under 0.01%</text>
              </svg>
            )}
            {c.k === 'grade' && (
              <svg viewBox="0 0 400 260">
                <rect className="grade-sheet" x="96" y="22" width="208" height="218" rx="4" />
                {[58, 76, 94, 112, 196, 212].map((y, i) => <rect key={y} className="grade-line" x="118" y={y} width={i % 3 === 2 ? 96 : 164} height="5" rx="2" />)}
                <g className="grade-stamp" style={{ '--t': '.25s' } as CSSProperties}><rect x="118" y="132" width="70" height="44" rx="5" /><text x="153" y="162">MS</text></g>
                <g className="grade-stamp" style={{ '--t': '.6s' } as CSSProperties}><rect x="200" y="132" width="86" height="44" rx="5" /><text x="243" y="162">EN8D</text></g>
              </svg>
            )}
          </div>
        </div>
        <div className="lab-copy">
          <h2 id="q-h" className="lab-h">Tested before it leaves the yard</h2>
          <p className="lead">We run our own chemical and physical laboratory, so we don't wait on outside labs to clear a heat.</p>
          <div className="lab-checks" role="group" aria-label="What we check">
            {CHECKS.map((x, i) => (
              <button key={x.k} type="button" className={cn('lab-check', i === pick && 'is-on')} aria-pressed={i === pick} onClick={() => setPick(i)}>
                <span className="lab-check-t">{x.t}</span>
                <span className="lab-check-d">{x.d}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/** The plant photos behind steel shutters that roll up like furnace doors. */
function Facility({ onOpen }: { onOpen: (g: (typeof GALLERY)[number]) => void }) {
  const [open, setOpen] = useState(0)
  return (
    <section className="doors" id="facility" aria-labelledby="f-h">
      <div className="wrap doors-head">
        <h2 id="f-h" className="h2 h-light">Melt, cast, roll, ship</h2>
        <p className="lead-dim">What happens to every heat between the furnace and the truck. Open a door, then select the photo to see it larger.</p>
      </div>
      <ul className="wrap doors-row">
        {GALLERY.map((g, i) => (
          <li key={g.src} className={cn('door', i === open && 'is-open')} onMouseEnter={() => setOpen(i)}>
            <button type="button" className="door-btn" onFocus={() => setOpen(i)} onClick={() => (i === open ? onOpen(g) : setOpen(i))} aria-label={`Enlarge photo: ${g.caption}`}>
              <img src={g.src} alt="" loading="lazy" width={900} height={600} />
              <span className="door-glow" aria-hidden="true" />
              <span className="door-shutter" aria-hidden="true" />
              <span className="door-tag" aria-hidden="true">{g.caption.split(',')[0]}</span>
              <span className="door-cap">{g.caption}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function FromTheMd() {
  return (
    <section className="sec sec-zinc md-home" aria-labelledby="md-h">
      <div className="wrap md-home-in">
        <Portrait />
        <div className="md-home-copy">
          <h2 id="md-h" className="md-home-k">From the managing director</h2>
          <HeatWords className="md-home-line" text="Founded and led by Sanjay V. Pan for more than two decades. Chemistry is checked before the melt and again before dispatch, so customers get the steel they approved." />
          <MoreLink to="/md-desk">Read the MD's message</MoreLink>
        </div>
      </div>
    </section>
  )
}

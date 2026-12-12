/*
 * Rolling mill: a pinned section where scrolling down moves the plant sideways.
 * Pinning approach adapted from "Horizontal Scroll Gallery" by @pulkitxm on
 * 21st.dev (https://21st.dev/@pulkitxm/components/horizontal-scroll-gallery),
 * rewritten with motion values. One continuous steel strand runs under every
 * stage and cools along its length; a gauge reads the temperature at the
 * centre of the screen.
 */
import { useLayoutEffect, useRef, useState } from 'react'
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react'
import { Link } from 'react-router-dom'
import { STEPS } from '@/data/site'
import { fmtTemp, tempColor } from '@/lib/heat'
import { Arrow } from './Profile'

const temps = STEPS.map((s) => s.temp)
export const tempAt = (f: number) => {
  // f: 0..1 across the stages
  const x = Math.max(0, Math.min(STEPS.length - 1, f * (STEPS.length - 1)))
  const k = Math.min(STEPS.length - 2, Math.floor(x))
  return temps[k] + (temps[k + 1] - temps[k]) * (x - k)
}
// the strand's colour along its length, sampled at each stage
const strandGradient = `linear-gradient(90deg, ${STEPS.map((s, i) => `${tempColor(s.temp)} ${((i + 0.5) / STEPS.length) * 100}%`).join(', ')})`

export function RollingMill({ withLink = true, headingLevel = 2 }: { withLink?: boolean; headingLevel?: 2 | 3 }) {
  const wrap = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [maxX, setMaxX] = useState(0)
  const [state, setState] = useState({ temp: temps[0], active: 0 })
  const { scrollYProgress } = useScroll({ target: wrap, offset: ['start start', 'end end'] })
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 })
  const x = useTransform(smooth, (v) => -v * maxX)

  useLayoutEffect(() => {
    const measure = () => { if (track.current) setMaxX(Math.max(0, track.current.scrollWidth - window.innerWidth)) }
    measure()
    const ro = new ResizeObserver(measure)
    if (track.current) ro.observe(track.current)
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  useMotionValueEvent(smooth, 'change', (v) => {
    const t = tempAt(v)
    const active = Math.round(Math.max(0, Math.min(1, v)) * (STEPS.length - 1))
    setState((s) => (Math.abs(s.temp - t) > 2 || s.active !== active ? { temp: t, active } : s))
  })

  const H = headingLevel === 2 ? 'h2' : 'h3'
  const color = tempColor(state.temp)
  const glow = Math.max(0, Math.min(1, (state.temp - 400) / 1200))

  return (
    <section ref={wrap} className="mill" aria-labelledby="mill-h" style={{ ['--c' as string]: color, ['--g' as string]: glow }}>
      <div className="mill-pin">
        <div className="mill-top wrap">
          <div>
            <H id="mill-h" className="h2 h-light">Follow one heat through the plant</H>
            <p className="lead-dim">Everything from melting to rolling happens on one site at Wankaner. Keep scrolling to watch the steel cool.</p>
          </div>
          <div className="mill-gauge" aria-hidden="true">
            <span className="mill-temp num">{fmtTemp(state.temp)} °C</span>
            <span className="mill-where">{STEPS[state.active].where}</span>
            <span className="mill-dot" />
          </div>
        </div>

        <motion.div ref={track} className="mill-track" style={{ x }}>
          <div className="mill-strand" style={{ background: strandGradient }} aria-hidden="true">
            <span className="mill-strand-shine" />
          </div>
          {STEPS.map((s, i) => (
            <article key={s.title} className={`mill-stage${i === state.active ? ' is-on' : ''}`}>
              <span className="mill-n num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="mill-t">{s.title}</h3>
              <p className="mill-w">{s.where}</p>
              <p className="mill-d">{s.text}</p>
              <span className="mill-roll" aria-hidden="true"><i /><i /></span>
            </article>
          ))}
          <div className="mill-end">
            <p className="fine">Temperatures are typical values for each stage. Only the rolling figure comes from our plant records.</p>
            {withLink && <Link className="link" to="/process">Read about each stage <Arrow /></Link>}
          </div>
        </motion.div>

        <div className="mill-progress" aria-hidden="true"><motion.span style={{ scaleX: smooth }} /></div>
      </div>
    </section>
  )
}

/** Plain stacked version for small screens and reduced motion. */
export function MillList({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <section className="mill-list" aria-labelledby="milll-h">
      <div className="wrap">
        <H id="milll-h" className="h2 h-light">Follow one heat through the plant</H>
        <p className="lead-dim">Everything from melting to rolling happens on one site at Wankaner.</p>
        <ol>
          {STEPS.map((s, i) => (
            <li key={s.title} style={{ ['--c' as string]: tempColor(s.temp) }}>
              <span className="ml-bar" aria-hidden="true" />
              <div>
                <p className="ml-meta num">Stage {i + 1}, about {fmtTemp(s.temp)} °C</p>
                <h3 className="mill-t">{s.title}</h3>
                <p className="mill-w">{s.where}</p>
                <p className="mill-d">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="fine">Temperatures are typical values for each stage. Only the rolling figure comes from our plant records.</p>
      </div>
    </section>
  )
}

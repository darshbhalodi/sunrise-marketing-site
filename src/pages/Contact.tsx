import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CONTACT } from '@/data/site'
import { Crumbs } from '@/components/Sections'
import { Arrow } from '@/components/Profile'
import { Burst, PourText, usePointerVars } from '@/components/Forge'
import { useMedia, useTitle } from '@/lib/hooks'
import '@/styles/about.css'
import '@/styles/contact.css'

export default function Contact() {
  useTitle('Contact | Sunrise Multi Steel')
  return (
    <>
      <ContactHero />
      <Channels />
      <Route />
      <section className="sec ct-end" aria-labelledby="end-h">
        <div className="wrap ct-end-in">
          <div>
            <h2 id="end-h" className="h2">Know the size and tonnage?</h2>
            <p className="lead">Send it through the enquiry form and our sales team comes back with availability, grade options and a price.</p>
          </div>
          <div className="ct-end-links">
            <Link className="btn btn-heat" to="/enquiry">Start an enquiry <Arrow /></Link>
            <Link className="btn btn-line" to="/products">See sizes and grades</Link>
          </div>
        </div>
      </section>
    </>
  )
}

function ContactHero() {
  const ref = usePointerVars<HTMLElement>()
  return (
    <section className="ab-hero ct-hero" ref={ref}>
      <div className="ab-hero-heat" aria-hidden="true" />
      <div className="wrap ab-hero-in">
        <Crumbs items={[['Home', '/'], ['Contact']]} light />
        <PourText className="ab-title ct-title" lines={['Talk straight', 'to the mill.']} delay={0.2} />
        <div className="ab-hero-foot">
          <p className="lead-dim">
            We make the steel we sell. Our sales team at the Rajkot office handles enquiries for billets, bars
            and structural sections, and works directly with our own plant.
          </p>
          <RajkotClock />
        </div>
      </div>
    </section>
  )
}

/** The current time at the sales office, so buyers in other time zones know when they are calling. */
function RajkotClock() {
  const fmt = useRef(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }))
  const day = useRef(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'long' }))
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const [h, m, s] = fmt.current.format(now).split(':')
  return (
    <div className="ct-clock">
      <p className="ct-clock-k">Time in Rajkot now</p>
      <p className="ct-clock-v num" aria-hidden="true">{h}<span className="ct-colon">:</span>{m}<small>{s}</small></p>
      <p className="visually-hidden">{h}:{m}</p>
      <p className="ct-clock-d">{day.current.format(now)}, India Standard Time</p>
    </div>
  )
}

function Channels() {
  return (
    <section className="sec ct-ch" aria-labelledby="ch-h">
      <div className="wrap">
        <h2 id="ch-h" className="h3 ct-ch-h">Reach the sales team</h2>
        <ul className="ch-list">
          <Channel label="Call" href={CONTACT.phoneHref} value={CONTACT.phone} num copy={CONTACT.phone} />
          <Channel label="WhatsApp" href={CONTACT.wa} value="Message us" external note="Opens WhatsApp with our sales number" />
          <Channel label="Email" href={`mailto:${CONTACT.email}`} value={CONTACT.email} copy={CONTACT.email} />
        </ul>
      </div>
    </section>
  )
}

/**
 * One way to reach us, set big. Hovering pours molten steel across the row; leaving lets
 * it drain away. A copy button sends the value to the clipboard with a shower of sparks.
 */
function Channel({ label, href, value, copy, num = false, external = false, note }: {
  label: string; href: string; value: string; copy?: string; num?: boolean; external?: boolean; note?: string
}) {
  const ref = usePointerVars<HTMLLIElement>()
  return (
    <li className={`ch${copy ? ' has-copy' : ''}`} ref={ref}>
      <a className="ch-link" href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        <span className="ch-k">{label}</span>
        <span className={`ch-v${num ? ' num' : ''}`}>{value}</span>
        {note && <span className="visually-hidden">{note}</span>}
        <span className="ch-go" aria-hidden="true"><Arrow /></span>
      </a>
      {copy && <CopyButton text={copy} label={`Copy ${label.toLowerCase()}`} />}
    </li>
  )
}

function CopyButton({ text, label, className = 'ch-copy', children }: { text: string; label: string; className?: string; children?: ReactNode }) {
  const [shots, setShots] = useState(0)
  const [done, setDone] = useState(false)
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => setDone(false), 1800)
    return () => clearTimeout(t)
  }, [done, shots])
  const go = async () => {
    try { await navigator.clipboard.writeText(text) } catch { return }
    setDone(true)
    setShots((n) => n + 1)
  }
  return (
    <button type="button" className={className} onClick={go} aria-label={done ? 'Copied' : label}>
      {children ?? (done ? 'Copied' : 'Copy')}
      {shots > 0 && !reduced && <Burst key={shots} />}
      <span className="visually-hidden" aria-live="polite">{done ? 'Copied to clipboard' : ''}</span>
    </button>
  )
}

/* ---------- Two addresses, one company ---------- */

const ARC = 'M110,250 C330,30 670,30 890,250'

function Route() {
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  return (
    <section className="sec route" aria-labelledby="route-h">
      <div className="wrap">
        <div className="stages-head">
          <h2 id="route-h" className="h2 h-light">Two addresses, one company</h2>
          <p className="lead-dim">Orders are taken at our office in Rajkot. Steel is made at our plant in Garida, near Wankaner, and sent out from there.</p>
        </div>
        <div className="route-map" aria-hidden="true">
          <svg viewBox="0 0 1000 300">
            <defs>
              <linearGradient id="route-hot" x1="1" x2="0" y1="0" y2="0">
                <stop offset="0" stopColor="#FFF4D6" /><stop offset=".25" stopColor="#FFC864" /><stop offset=".6" stopColor="#F59612" /><stop offset="1" stopColor="#C2410C" />
              </linearGradient>
              <radialGradient id="route-glow"><stop offset="0" stopColor="#F59612" stopOpacity=".55" /><stop offset="1" stopColor="#F59612" stopOpacity="0" /></radialGradient>
            </defs>
            <path d={ARC} className="route-track" />
            <path d={ARC} className="route-flow" stroke="url(#route-hot)" />
            {!reduced && [0, 1.3, 2.6].map((b) => (
              <g key={b}>
                <circle r="16" fill="url(#route-glow)"><animateMotion dur="3.9s" begin={`${b}s`} repeatCount="indefinite" path={ARC} keyPoints="1;0" keyTimes="0;1" calcMode="linear" /></circle>
                <rect x="-7" y="-7" width="14" height="14" rx="1.5" className="route-billet"><animateMotion dur="3.9s" begin={`${b}s`} repeatCount="indefinite" path={ARC} keyPoints="1;0" keyTimes="0;1" calcMode="linear" rotate="auto" /></rect>
              </g>
            ))}
            {!reduced && [0.6, 2.55].map((b) => (
              <circle key={b} r="4" className="route-order"><animateMotion dur="3.9s" begin={`${b}s`} repeatCount="indefinite" path={ARC} calcMode="linear" /></circle>
            ))}
            <g className="route-node" transform="translate(110 250)"><circle r="30" className="route-pulse" /><circle r="13" /></g>
            <g className="route-node route-node-hot" transform="translate(890 250)"><circle r="30" className="route-pulse" /><circle r="13" /></g>
            <text className="route-label" x="110" y="296" textAnchor="middle">Rajkot</text>
            <text className="route-label route-label-hot" x="890" y="296" textAnchor="middle">Garida</text>
          </svg>
          <ul className="route-legend">
            <li><i className="lg-steel" />Steel going out</li>
            <li><i className="lg-order" />Orders coming in</li>
          </ul>
        </div>
        <div className="route-cards">
          <Place k="Sales office" name="Rajkot" address={CONTACT.office} map={CONTACT.officeMap} />
          <Place k="Plant" name="Garida, Wankaner" address={CONTACT.factory} map={CONTACT.factoryMap} hot />
        </div>
      </div>
    </section>
  )
}

function Place({ k, name, address, map, hot = false }: { k: string; name: string; address: string; map: string; hot?: boolean }) {
  return (
    <article className={`place${hot ? ' place-hot' : ''}`}>
      <p className="place-k">{k}</p>
      <h3 className="place-name">{name}</h3>
      <address>{address}</address>
      <div className="place-acts">
        <a className="link" href={map} target="_blank" rel="noopener noreferrer">Open in Google Maps <Arrow /></a>
        <CopyButton text={address} label={`Copy the ${k.toLowerCase()} address`} className="place-copy" />
      </div>
    </article>
  )
}

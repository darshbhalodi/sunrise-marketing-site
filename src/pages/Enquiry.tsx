import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'motion/react'
import { CONTACT, PRODUCTS } from '@/data/site'
import { Crumbs } from '@/components/Sections'
import { ProductShot } from '@/components/ProductShot'
import { Burst, PourText, usePointerVars } from '@/components/Forge'
import { useMedia, useTitle } from '@/lib/hooks'
import { cn } from '@/lib/heat'
import '@/styles/about.css'
import '@/styles/contact.css'
import '@/styles/enquiry.css'

type F = { product: string; size: string; grade: string; qty: string; city: string; notes: string; name: string; company: string; email: string; phone: string }
const LABELS: [keyof F, string][] = [['product', 'Product'], ['size', 'Size'], ['grade', 'Grade'], ['qty', 'Quantity'], ['city', 'Delivery city'], ['notes', 'Notes'], ['name', 'Name'], ['company', 'Company'], ['email', 'Email'], ['phone', 'Phone']]
const STEP_FIELDS: (keyof F)[][] = [['size', 'qty'], ['name', 'company', 'email', 'phone']]
const STEP_NAMES = ['The steel', 'Your details', 'Check and send']
/** Daily output of the plant, from the company's own figures. */
const PER_DAY = 500

function validate(k: keyof F, v: string): string {
  const val = v.trim()
  const names: Partial<Record<keyof F, string>> = { size: 'the size', qty: 'the quantity in tonnes', name: 'your name', company: 'your company', email: 'your email', phone: 'your phone number' }
  if (!val) return `Enter ${names[k]}.`
  if (k === 'qty' && !(parseFloat(val) >= 1)) return 'Enter at least 1 tonne.'
  if (k === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return 'Enter an email address like name@company.com.'
  if (k === 'phone' && val.replace(/\D/g, '').length < 10) return 'Enter a phone number with at least 10 digits.'
  return ''
}

/** How an order compares with a day at the plant, in words. */
function meltText(t: number) {
  if (!(t > 0)) return `Our plant makes ${PER_DAY} tonnes or more a day. Enter a quantity to see how yours compares.`
  const h = (t / PER_DAY) * 24
  if (h < 1) return `${t} tonnes is under an hour of our daily output.`
  if (h < 23.5) return `${t} tonnes is about ${Math.round(h)} hour${Math.round(h) === 1 ? '' : 's'} of our daily output.`
  const d = t / PER_DAY
  return `${t} tonnes is about ${d < 1.05 ? 'one full day' : `${d.toFixed(1)} days`} of our output.`
}

const gradesOf = (name: string) => [...(PRODUCTS.find((p) => p.name === name)?.grades.split(', ') ?? ['MS']), 'Not sure yet']

export default function Enquiry() {
  useTitle('Request a quote | Sunrise Multi Steel')
  const [qs] = useSearchParams()
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const initialProduct = PRODUCTS.find((p) => p.name === qs.get('product'))?.name ?? PRODUCTS[0].name
  const [f, setF] = useState<F>({ product: initialProduct, size: qs.get('size') ?? '', grade: 'MS', qty: '', city: '', notes: '', name: '', company: '', email: '', phone: '' })
  const [err, setErr] = useState<Partial<Record<keyof F, string>>>({})
  const [step, setStep] = useState(0)
  const [sparks, setSparks] = useState(0)
  const [sentBy, setSentBy] = useState<'' | 'email' | 'WhatsApp'>('')
  const formRef = useRef<HTMLFormElement>(null)
  const product = PRODUCTS.find((p) => p.name === f.product) ?? PRODUCTS[0]

  const put = (k: keyof F, v: string) => {
    setF((s) => ({ ...s, [k]: v }))
    if (err[k]) setErr((x) => ({ ...x, [k]: '' }))
  }
  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => put(k, e.target.value)
  const pickProduct = (name: string) => {
    if (name === f.product) return
    // A new product has its own sizes and grades, so the old ones no longer apply.
    setF((s) => ({ ...s, product: name, size: '', grade: gradesOf(name).includes(s.grade) ? s.grade : 'MS' }))
    setSparks((n) => n + 1)
  }
  const next = () => {
    const errs: Partial<Record<keyof F, string>> = {}
    for (const k of STEP_FIELDS[step]) { const m = validate(k, f[k]); if (m) errs[k] = m }
    setErr(errs)
    const first = Object.keys(errs)[0]
    if (first) { (formRef.current?.elements.namedItem(first) as HTMLElement | null)?.focus(); return }
    go(step + 1)
  }
  const go = (n: number) => {
    setStep(n)
    setSentBy('')
    requestAnimationFrame(() => {
      const top = formRef.current?.getBoundingClientRect().top ?? 0
      if (top < 80) window.scrollBy({ top: top - 100, behavior: reduced ? 'auto' : 'smooth' })
      formRef.current?.querySelector<HTMLElement>('legend')?.focus({ preventScroll: true })
    })
  }

  const rows = useMemo(() => LABELS.map(([k, l]) => [l, k === 'qty' && f.qty ? `${f.qty} tonnes` : f[k].trim()] as const).filter(([, v]) => v), [f])
  const text = `Quote request\n\n${rows.map(([l, v]) => `${l}: ${v}`).join('\n')}`
  const subject = `Quote request: ${f.product}${f.size ? `, ${f.size}` : ''}`
  const tonnes = parseFloat(f.qty)

  const field = (k: keyof F, label: string, { 'aria-describedby': note, ...props }: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="field">
      <label htmlFor={`f-${k}`}>{label}</label>
      <input id={`f-${k}`} name={k} value={f[k]} onChange={set(k)} aria-invalid={!!err[k] || undefined} aria-describedby={cn(err[k] && `e-${k}`, note) || undefined} {...props} />
      {err[k] && <p className="field-msg" id={`e-${k}`}>{err[k]}</p>}
    </div>
  )

  return (
    <>
      <EnquiryHero />
      <section className="eq-body" aria-label="Enquiry form">
        <div className="wrap eq-grid">
          <form ref={formRef} className="eq-form" noValidate onSubmit={(e) => e.preventDefault()}>
            <ol className="eq-steps" aria-label="Progress" style={{ '--p': step / 2 } as CSSProperties}>
              {STEP_NAMES.map((n, i) => <li key={n} className={cn(i < step && 'done', i === step && 'now')} aria-current={i === step ? 'step' : undefined}><span>{n}</span></li>)}
            </ol>
            <AnimatePresence mode="wait" initial={false}>
              <motion.fieldset key={step} className="eq-pane"
                initial={reduced ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? undefined : { opacity: 0, y: -12 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}>
                {step === 0 && <>
                  <legend className="eq-legend" tabIndex={-1}>Which steel do you need?</legend>
                  <fieldset className="eq-prods">
                    <legend className="eq-sub">Product</legend>
                    <div className="eq-prod-grid">
                      {PRODUCTS.map((p) => {
                        const on = p.name === f.product
                        return (
                          <label key={p.slug} className={cn('eq-prod', on && 'is-on')}>
                            <input type="radio" name="product" value={p.name} checked={on} onChange={() => pickProduct(p.name)} />
                            <ProductShot slug={p.slug} className={cn('eq-prod-shot', on && 'is-hot')} />
                            <span className="eq-prod-name">{p.name}</span>
                            <span className="eq-prod-range">{p.range}</span>
                            {on && sparks > 0 && !reduced && <Burst key={sparks} count={14} />}
                          </label>
                        )
                      })}
                    </div>
                  </fieldset>

                  {product.sizes && (
                    <div className="eq-chips" role="group" aria-label={`Common ${product.one.toLowerCase()} sizes`}>
                      {product.sizes.map((s) => (
                        <button key={s} type="button" className={cn('eq-chip num', f.size === s && 'is-on')} aria-pressed={f.size === s} onClick={() => put('size', s)}>{s}</button>
                      ))}
                    </div>
                  )}
                  <div className="row2">
                    {field('size', product.input ? `${product.input.label} in ${product.input.unit}` : 'Size', {
                      placeholder: product.input ? `${product.input.min} to ${product.input.max}` : product.sizes?.[1] ?? '',
                      inputMode: product.input ? 'decimal' : undefined, className: 'num',
                    })}
                    <div className="field"><label htmlFor="f-grade">Grade</label>
                      <select id="f-grade" name="grade" value={f.grade} onChange={set('grade')}>{gradesOf(f.product).map((g) => <option key={g}>{g}</option>)}</select>
                    </div>
                  </div>

                  <div className="eq-qty">
                    <div className="row2">
                      {field('qty', 'Quantity in tonnes', { type: 'number', min: 1, inputMode: 'decimal', className: 'num', 'aria-describedby': 'melt-note' })}
                      {field('city', 'Delivery city', { autoComplete: 'address-level2' })}
                    </div>
                    <Melt tonnes={tonnes} />
                  </div>

                  <div className="field"><label htmlFor="f-notes">Anything else <span className="opt">optional</span></label>
                    <textarea id="f-notes" name="notes" rows={3} placeholder="Length, tolerance, delivery schedule" value={f.notes} onChange={set('notes')} />
                  </div>
                </>}
                {step === 1 && <>
                  <legend className="eq-legend" tabIndex={-1}>Who should we reply to?</legend>
                  <p className="eq-hint">Our sales team uses these only to reply to this enquiry.</p>
                  <div className="row2">{field('name', 'Your name', { autoComplete: 'name' })}{field('company', 'Company', { autoComplete: 'organization' })}</div>
                  <div className="row2">{field('email', 'Email', { type: 'email', autoComplete: 'email' })}{field('phone', 'Phone', { type: 'tel', autoComplete: 'tel' })}</div>
                </>}
                {step === 2 && <>
                  <legend className="eq-legend" tabIndex={-1}>Check and send</legend>
                  <dl className="summary eq-summary">{rows.map(([l, v]) => <div key={l} style={{ display: 'contents' }}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
                  <p className="eq-hint eq-hint-wide">Your slip is on the right. Check it, then choose how to send.</p>
                  <p className="eq-hint">Both buttons open your own app with the details filled in. Nothing is sent until you press send there.</p>
                  <div className="send-row">
                    <a className="btn btn-heat" href={`mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`} onClick={() => setSentBy('email')}>Send by email</a>
                    <a className="btn btn-line" href={`https://wa.me/${CONTACT.waNumber}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={() => setSentBy('WhatsApp')}>Send on WhatsApp</a>
                  </div>
                  <p className="eq-after" aria-live="polite">
                    {sentBy && <>Your {sentBy} app should now be open with the enquiry. If it did not open, call us on <a className="num" href={CONTACT.phoneHref}>{CONTACT.phone}</a>.</>}
                  </p>
                </>}
              </motion.fieldset>
            </AnimatePresence>
            <div className="eq-nav">
              {step > 0 && <button className="btn btn-line" type="button" onClick={() => go(step - 1)}>Back</button>}
              {step < 2 && <button className="btn btn-dark eq-next" type="button" onClick={next}>{step === 0 ? 'Continue to your details' : 'Check the slip'}</button>}
            </div>
          </form>

          <div className="eq-side">
            <Slip f={f} slug={product.slug} checked={step === 2} sparks={sparks} reduced={reduced} />
            <div className="eq-talk">
              <h2 className="eq-sub">Prefer to talk?</h2>
              <p><a className="big-link num" href={CONTACT.phoneHref}>{CONTACT.phone}</a></p>
              <p><a className="link" href={CONTACT.wa} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a> or write to <a className="link" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></p>
              <p className="fine">Sales office: {CONTACT.office}. Open Monday to Saturday.</p>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

function EnquiryHero() {
  const ref = usePointerVars<HTMLElement>()
  return (
    <section className="ab-hero eq-hero" ref={ref}>
      <div className="ab-hero-heat" aria-hidden="true" />
      <div className="wrap ab-hero-in">
        <Crumbs items={[['Home', '/'], ['Request a quote']]} light />
        <PourText className="ab-title eq-title" lines={['Name the steel.', 'Get the price.']} delay={0.15} />
        <p className="lead-dim eq-lead">
          Three short steps. Pick the product, give the size and tonnage, and our sales team in Rajkot
          replies with availability and a price.
        </p>
      </div>
    </section>
  )
}

/** A bar that fills like a ladle: the order against one day of the plant's output. */
function Melt({ tonnes }: { tonnes: number }) {
  const share = tonnes > 0 ? tonnes / PER_DAY : 0
  return (
    <div className={cn('melt', share > 0 && 'is-on', share > 1 && 'is-over')} style={{ '--fill': Math.min(share, 1) } as CSSProperties}>
      <div className="melt-bar" aria-hidden="true">
        <span className="melt-fill" />
        <span className="melt-ticks" />
      </div>
      <div className="melt-scale" aria-hidden="true"><span>0</span><span>Half a day</span><span>{PER_DAY} t, one day</span></div>
      <p className="melt-note" id="melt-note">{meltText(tonnes)}</p>
    </div>
  )
}

/** The enquiry as a mill slip that fills in while the buyer types. It mirrors the form, so it is hidden from screen readers. */
function Slip({ f, slug, checked, sparks, reduced }: { f: F; slug: (typeof PRODUCTS)[number]['slug']; checked: boolean; sparks: number; reduced: boolean }) {
  const today = useMemo(() => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date()), [])
  const rows: [string, string][] = [
    ['Product', f.product],
    ['Size', f.size.trim()],
    ['Grade', f.grade],
    ['Quantity', f.qty ? `${f.qty} tonnes` : ''],
    ['Deliver to', f.city.trim()],
    ['For', [f.name.trim(), f.company.trim()].filter(Boolean).join(', ')],
    ['Reply to', f.email.trim() || f.phone.trim()],
  ]
  const filled = rows.filter(([, v]) => v).length
  return (
    <div className={cn('slip-wrap', checked && 'is-checked')} aria-hidden="true">
    <div className="slip">
      <div className="slip-head">
        <span className="slip-title">Enquiry slip</span>
        <span className="num">{today}</span>
      </div>
      <div className="slip-shot">
        <ProductShot key={slug} slug={slug} large className={cn('is-quench')} />
        {sparks > 0 && !reduced && <Burst key={sparks} count={18} />}
      </div>
      <dl className="slip-rows">
        {rows.map(([l, v]) => (
          <div key={l} className={cn('slip-row', v && 'has-v')}>
            <dt>{l}</dt>
            <dd key={v} className="slip-v">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="slip-foot">
        <span className="slip-count num">{filled} of {rows.length} filled</span>
        <span>Sunrise Multi Steel, Rajkot</span>
      </div>
    </div>
      <div className="slip-stamp">
        <span>Ready to send</span>
        <small className="num">{today}</small>
      </div>
      {checked && !reduced && <span className="slip-burst"><Burst count={22} /></span>}
    </div>
  )
}

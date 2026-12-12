import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CONTACT, PRODUCTS, productBySlug, type Product as Item } from '@/data/site'
import { ProductShot } from '@/components/ProductShot'
import { Crumbs } from '@/components/Sections'
import { useTitle } from '@/lib/hooks'
import NotFound from './NotFound'

const ProductStage = lazy(() => import('@/components/stage/ProductStage'))

const nums = (s: string) => (s.match(/\d+(\.\d+)?/g) ?? []).map(Number)

/** What to print on the cut face: the chosen size, or the range we roll. */
function dimLabels(p: Item, size: string): string[] {
  if (p.sizes) {
    if (size) return nums(size).map((n) => `${n} mm`)
    const all = p.sizes.map(nums)
    const parts = Math.max(...all.map((a) => a.length))
    return Array.from({ length: parts }, (_, i) => {
      const v = all.map((a) => a[i] ?? a[0])
      const lo = Math.min(...v), hi = Math.max(...v)
      return lo === hi ? `${lo} mm` : `${lo}–${hi} mm`
    })
  }
  if (p.input) {
    const n = parseFloat(size)
    return [isNaN(n) ? `${p.input.min}–${p.input.max} mm` : `${n} mm`]
  }
  return []
}

function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

export default function Product() {
  const { slug } = useParams()
  const p = productBySlug(slug)
  const [size, setSize] = useState('')
  const [raw, setRaw] = useState('')
  const [msg, setMsg] = useState('')
  const [gl] = useState(hasWebGL)
  useTitle(p ? `${p.name}, ${p.range} | Sunrise Multi Steel` : 'Not found | Sunrise Multi Steel')
  useEffect(() => { setSize(''); setRaw(''); setMsg('') }, [slug])
  if (!p) return <NotFound />

  const idx = PRODUCTS.indexOf(p)
  const others = [...PRODUCTS.slice(idx + 1), ...PRODUCTS.slice(0, idx)].slice(0, 3)
  const q = `/enquiry?product=${encodeURIComponent(p.name)}${size ? `&size=${encodeURIComponent(size)}` : ''}`
  const onInput = (v: string) => {
    setRaw(v)
    const n = parseFloat(v)
    if (!v) { setMsg(''); setSize(''); return }
    if (!p.input || isNaN(n) || n < p.input.min || n > p.input.max) {
      setMsg(`We roll ${p.input?.min} to ${p.input?.max} mm. For other sizes, ask our sales team.`); setSize('')
    } else { setMsg(''); setSize(`${n} mm`) }
  }

  const stageSize = p.sizes ? (
    <>
      <label htmlFor="stage-size">Size</label>
      <select id="stage-size" value={size} onChange={(e) => setSize(e.target.value)}>
        <option value="">All sizes</option>
        {p.sizes.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
    </>
  ) : p.input ? (
    <>
      <label htmlFor="stage-range">{p.input.label}</label>
      <input id="stage-range" type="range" min={p.input.min} max={p.input.max} step={1}
        value={raw && !msg ? raw : Math.round((p.input.min + p.input.max) / 2)}
        onChange={(e) => onInput(e.target.value)} aria-valuetext={size || 'Not chosen'} />
      <output htmlFor="stage-range" className="num">{size || 'Slide to pick'}</output>
    </>
  ) : null

  return (
    <>
      <section className="phero">
        <div className={`wrap phero-grid${gl ? ' has-stage' : ''}`}>
          <div>
            <Crumbs light items={[['Home', '/'], ['Products', '/products'], [p.name]]} />
            <h1 className="h1 h-light">{p.name}</h1>
            <p className="lead-dim">{p.short}</p>
            <dl className="pfacts">
              <div><dt>Size range</dt><dd className="num">{p.range}</dd></div>
              <div><dt>Grades</dt><dd>{p.grades}</dd></div>
              <div><dt>Length</dt><dd className="num">4 to 12 m</dd></div>
            </dl>
          </div>
          <div className="phero-art">
            {gl ? (
              <Suspense fallback={<div className="stage stage-wait"><ProductShot slug={p.slug} large eager className="big-shot is-quench" /></div>}>
                <ProductStage key={p.slug} shape={p.slug} label={p.one.toLowerCase()} dims={dimLabels(p, size)} sizeControl={stageSize} />
              </Suspense>
            ) : (
              <div className="cooling"><ProductShot slug={p.slug} large eager className="big-shot is-quench" /></div>
            )}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap pbody">
          <div className="prose">
            <h2 className="h3">About our {p.name.toLowerCase()}</h2>
            {p.body.map((t) => <p key={t}>{t}</p>)}
            <h2 className="h3">Where they're used</h2>
            <ul className="ticks">{p.apps.map((a) => <li key={a}>{a}</li>)}</ul>
            <h2 className="h3">Specifications</h2>
            <div className="table-scroll" tabIndex={0} role="region" aria-label={`${p.name} specifications`}>
              <table className="spec">
                <thead><tr><th scope="col">{p.input ? p.input.label : 'Size'}</th><th scope="col">Grades</th><th scope="col">Length</th></tr></thead>
                <tbody>
                  {(p.sizes ?? [p.range]).map((s) => (
                    <tr key={s}><td className="num">{s}</td><td>{p.grades}</td><td className="num">4 to 12 m</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="fine">From our current catalogue. Confirm grade, length and tolerance with sales for your order.</p>
          </div>

          <aside className="quote-box" aria-labelledby="qb-h">
            <h2 id="qb-h" className="h3">Get a price</h2>
            {p.sizes ? (
              <fieldset className="picker">
                <legend>Choose a size</legend>
                <ul className="chips">
                  {p.sizes.map((s) => (
                    <li key={s}>
                      <button type="button" className="chip" aria-pressed={size === s} onClick={() => setSize(size === s ? '' : s)}>{s}</button>
                    </li>
                  ))}
                </ul>
              </fieldset>
            ) : p.input && (
              <div className="picker">
                <label htmlFor="size-in">{p.input.label} in {p.input.unit} ({p.input.min} to {p.input.max})</label>
                <input id="size-in" className="num" type="number" inputMode="decimal" min={p.input.min} max={p.input.max} step={1}
                  placeholder={`e.g. ${Math.round((p.input.min + p.input.max) / 2)}`} value={raw}
                  onChange={(e) => onInput(e.target.value)} aria-invalid={!!msg || undefined} aria-describedby="size-msg" />
                <p className="field-msg" id="size-msg" aria-live="polite">{msg}</p>
              </div>
            )}
            <Link className="btn btn-heat btn-block" to={q}>
              {size ? `Request a quote for ${size} ${p.name.toLowerCase()}` : `Request a quote for ${p.name.toLowerCase()}`}
            </Link>
            <p className="qb-alt">Or call <a className="num" href={CONTACT.phoneHref}>{CONTACT.phone}</a></p>
          </aside>
        </div>
      </section>

      <section className="sec sec-zinc" aria-labelledby="rel-h">
        <div className="wrap">
          <h2 id="rel-h" className="h3">Also rolled at Sunrise</h2>
          <ul className="rels">
            {others.map((o) => (
              <li key={o.slug}>
                <Link className="rel heats" to={`/products/${o.slug}`}>
                  <ProductShot slug={o.slug} className="rel-shot" />
                  <span><strong>{o.name}</strong><small className="num">{o.range}</small></span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}

import { Link } from 'react-router-dom'
import { PRODUCTS } from '@/data/site'
import { ProductShot } from '@/components/ProductShot'
import { useTitle } from '@/lib/hooks'

export default function NotFound() {
  useTitle('Page not found | Sunrise Multi Steel')
  return (
    <section className="page-head page-head-dark nf">
      <div className="wrap">
        <p className="nf-code num" aria-hidden="true">404</p>
        <h1 className="h1 h-light">This page has cooled off.</h1>
        <p className="lead-dim">The address may have changed. Pick a product or head back to the home page.</p>
        <ul className="nf-list">
          {PRODUCTS.map((p) => (
            <li key={p.slug}><Link className="heats" to={`/products/${p.slug}`}><ProductShot slug={p.slug} className="nf-shot" />{p.name}</Link></li>
          ))}
        </ul>
        <Link className="btn btn-heat" to="/">Go to the home page</Link>
      </div>
    </section>
  )
}

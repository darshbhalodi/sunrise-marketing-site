import { Link } from 'react-router-dom'
import { PRODUCTS } from '@/data/site'
import { Arrow } from '@/components/Profile'
import { ProductShot } from '@/components/ProductShot'
import { Cta, PageHead } from '@/components/Sections'
import { useTitle } from '@/lib/hooks'

export default function Products() {
  useTitle('Products | Sunrise Multi Steel')
  return (
    <>
      <PageHead title="Products" lead="Billets from our caster, and the bars and structural sections we roll from them." crumbs={[['Home', '/'], ['Products']]} />
      <section className="sec sec-tight">
        <div className="wrap">
          <div className="pgrid">
            {PRODUCTS.map((p) => (
              <article className="pcard" key={p.slug}>
                <Link className="heats" to={`/products/${p.slug}`}>
                  <ProductShot slug={p.slug} large className="pcard-shot" />
                  <p className="pcard-kind">{p.kind}</p>
                  <h2 className="pcard-name">{p.name}</h2>
                  <p>{p.short}</p>
                  <span className="link">View sizes <Arrow /></span>
                </Link>
              </article>
            ))}
            <article className="pcard pcard-ask">
              <Link to="/enquiry">
                <p className="pcard-kind">Other sizes</p>
                <h2 className="pcard-name">Need a size that isn't listed?</h2>
                <p>Sizes above are from our current catalogue. Other sizes are rolled on request.</p>
                <span className="link">Ask our sales team <Arrow /></span>
              </Link>
            </article>
          </div>
        </div>
      </section>
      <section className="sec sec-zinc" aria-labelledby="cmp-h">
        <div className="wrap">
          <h2 id="cmp-h" className="h2">Compare at a glance</h2>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Product comparison table">
            <table className="spec">
              <thead><tr><th scope="col">Product</th><th scope="col">Type</th><th scope="col">Size range</th><th scope="col">Grades</th><th scope="col">Length</th><th scope="col">Typical uses</th></tr></thead>
              <tbody>
                {PRODUCTS.map((p) => (
                  <tr key={p.slug}>
                    <th scope="row"><Link to={`/products/${p.slug}`}>{p.name}</Link></th>
                    <td>{p.kind}</td><td className="num">{p.range}</td><td>{p.grades}</td><td className="num">4 to 12 m</td>
                    <td>{p.apps.slice(0, 2).join('; ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fine">Specifications from our current catalogue. Confirm with sales for your order.</p>
        </div>
      </section>
      <Cta />
    </>
  )
}

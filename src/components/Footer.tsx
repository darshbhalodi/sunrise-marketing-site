import { Link } from 'react-router-dom'
import { CONTACT, PRODUCTS } from '@/data/site'
import { Arrow } from './Profile'

export function Footer() {
  return (
    <>
      <footer className="site-footer">
        <div className="wrap">
          <div className="foot-top">
            <p className="foot-line">Melted, cast and rolled at Wankaner. Sold from Rajkot.</p>
            <Link className="link foot-link" to="/enquiry">Request a quote <Arrow /></Link>
          </div>
          <div className="foot-grid">
            <div><img src="/logo-sunrise-white.png" alt="Sunrise Multi Steel" width={156} height={47} loading="lazy" /></div>
            <div>
              <h2 className="foot-h">Products</h2>
              <ul className="foot-list">
                {PRODUCTS.map((p) => <li key={p.slug}><Link to={`/products/${p.slug}`}>{p.name}</Link></li>)}
              </ul>
            </div>
            <div>
              <h2 className="foot-h">Company</h2>
              <ul className="foot-list">
                <li><Link to="/about">About</Link></li>
                <li><Link to="/md-desk">MD's desk</Link></li>
                <li><Link to="/process">Process</Link></li>
                <li><Link to="/products">Compare products</Link></li>
                <li><Link to="/enquiry">Request a quote</Link></li>
                <li><Link to="/contact">Contact</Link></li>
              </ul>
            </div>
            <div>
              <h2 className="foot-h">Reach us</h2>
              <address className="foot-addr">
                <p><strong>Office</strong><br />{CONTACT.office}</p>
                <p><strong>Plant</strong><br />{CONTACT.factory}</p>
                <p><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a><br /><a className="num" href={CONTACT.phoneHref}>{CONTACT.phone}</a></p>
              </address>
            </div>
          </div>
          <div className="foot-bottom">
            <p>© 2026 Sunrise Multi Steel Pvt. Ltd.</p>
            <a href="#main" className="to-top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0 }) }}>Back to top</a>
          </div>
        </div>
      </footer>
      <a className="wa" href={CONTACT.wa} target="_blank" rel="noopener noreferrer" aria-label="Chat with sales on WhatsApp">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5A8.5 8.5 0 0 1 7.6 19L4 20l1.1-3.4A8.5 8.5 0 1 1 20 11.5Z" /><path d="M9.5 9.2c.2-.5.4-.5.7-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.2.1.4-.1.6l-.5.6c.5.9 1.3 1.7 2.2 2.2l.6-.5c.2-.2.4-.2.6-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3 0 .5-.5.7-.5.2-1.6.4-3.1-.3-1.5-.7-2.8-2-3.5-3.5-.7-1.5-.5-2.6-.1-3.1Z" /></svg>
        <span>WhatsApp</span>
      </a>
    </>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CONTACT, PRODUCTS } from '@/data/site'
import { Arrow } from './Profile'
import { ProductShot } from './ProductShot'
import { cn } from '@/lib/heat'

type MenuId = 'company' | 'products' | null

export function Header({ dark }: { dark: boolean }) {
  const [menu, setMenu] = useState<MenuId>(null)
  const [drawer, setDrawer] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [pick, setPick] = useState(0)
  // load the large product pictures only once someone heads for the Products menu
  const [primed, setPrimed] = useState(false)
  const openedAt = useRef(0)
  const closeTimer = useRef<number | undefined>(undefined)
  const loc = useLocation()

  useEffect(() => { setMenu(null); setDrawer(false) }, [loc.pathname])

  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 8)
      if (y > 480 && y > last + 2) setHidden(true)
      else if (y < last - 2) setHidden(false)
      last = y
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenu(null); setDrawer(false) } }
    const onClick = (e: MouseEvent) => { if (!(e.target as Element).closest('.has-menu')) setMenu(null) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onClick)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('click', onClick) }
  }, [])

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : ''
    document.documentElement.classList.toggle('lenis-stopped', drawer)
  }, [drawer])

  const fine = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
  const open = (id: MenuId) => { if (id === 'products') setPrimed(true); window.clearTimeout(closeTimer.current); if (menu !== id) openedAt.current = Date.now(); setMenu(id) }
  const hoverProps = (id: MenuId) => fine ? {
    onMouseEnter: () => open(id),
    onMouseLeave: () => { closeTimer.current = window.setTimeout(() => setMenu((m) => (m === id ? null : m)), 160) },
  } : {}
  const toggle = (id: MenuId) => {
    if (menu === id && Date.now() - openedAt.current < 450) return
    if (menu === id) setMenu(null); else open(id)
  }

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className={cn('site-header', dark ? 'on-dark' : 'on-light', scrolled && 'is-scrolled', hidden && !menu && !drawer && 'is-hidden', drawer && 'menu-open')}>
        <div className="wrap header-row">
          <Link className="brand" to="/" aria-label="Sunrise Multi Steel, home">
            <img className="logo logo-light" src="/logo-sunrise-white.png" alt="Sunrise Multi Steel" width={156} height={47} />
            <img className="logo logo-dark" src="/logo-sunrise.png" alt="" aria-hidden="true" width={156} height={47} />
          </Link>
          <nav className="nav" aria-label="Main">
            <ul>
              <li className={cn('has-menu', menu === 'company' && 'open')} {...hoverProps('company')}>
                <button className="nav-link" type="button" aria-expanded={menu === 'company'} aria-controls="m-company" onClick={() => toggle('company')}>Company</button>
                <div className="menu menu-small" id="m-company">
                  <Link to="/about">About the company</Link>
                  <Link to="/md-desk">From the MD's desk</Link>
                  <Link to="/about#quality">Quality and testing</Link>
                </div>
              </li>
              <li className={cn('has-menu', menu === 'products' && 'open')} {...hoverProps('products')}>
                <button className="nav-link" type="button" aria-expanded={menu === 'products'} aria-controls="m-products" onClick={() => toggle('products')}>Products</button>
                <div className="menu menu-mega" id="m-products">
                  <div className="mega-list">
                    <ul className="mega-grid">
                      {PRODUCTS.map((p, k) => (
                        <li key={p.slug}>
                          <Link
                            className={cn('mega-item', pick === k && 'is-hot')}
                            to={`/products/${p.slug}`}
                            onMouseEnter={() => setPick(k)}
                            onFocus={() => setPick(k)}
                          >
                            <ProductShot slug={p.slug} className="mega-shot" />
                            <span><strong>{p.name}</strong><small>{p.range}</small></span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <Link className="mega-all" to="/products">Compare all products <Arrow /></Link>
                  </div>
                  <div className="mega-preview" aria-hidden="true">
                    {primed && PRODUCTS.map((p, k) => (
                      <ProductShot key={p.slug} slug={p.slug} large eager className={cn('mega-big', pick === k && 'is-quench')} />
                    ))}
                    <div className="mega-info" key={pick}>
                      <span className="mega-kind">{PRODUCTS[pick].kind}</span>
                      <span className="mega-name">{PRODUCTS[pick].name}</span>
                      <span className="mega-short">{PRODUCTS[pick].short}</span>
                      <span className="mega-grades">Grades {PRODUCTS[pick].grades}</span>
                    </div>
                  </div>
                </div>
              </li>
              <li><NavLink className="nav-link" to="/process">Process</NavLink></li>
              <li><NavLink className="nav-link" to="/contact">Contact</NavLink></li>
            </ul>
          </nav>
          <div className="header-cta">
            <Link className="btn btn-heat btn-sm" to="/enquiry">Request a quote</Link>
            <button className="burger" type="button" aria-label={drawer ? 'Close menu' : 'Open menu'} aria-expanded={drawer} aria-controls="drawer" onClick={() => setDrawer((d) => !d)}>
              <span /><span />
            </button>
          </div>
        </div>
      </header>
      <div className="drawer" id="drawer" hidden={!drawer} data-lenis-prevent>
        <nav aria-label="Mobile">
          <p className="drawer-label">Company</p>
          <ul>
            <li><Link to="/about">About the company</Link></li>
            <li><Link to="/md-desk">From the MD's desk</Link></li>
            <li><Link to="/process">Our process</Link></li>
            <li><Link to="/contact">Contact</Link></li>
          </ul>
          <p className="drawer-label">Products</p>
          <ul className="drawer-cols">
            {PRODUCTS.map((p) => <li key={p.slug}><Link className="drawer-prod" to={`/products/${p.slug}`}><ProductShot slug={p.slug} className="drawer-shot" />{p.name}</Link></li>)}
          </ul>
        </nav>
        <div className="drawer-foot">
          <Link className="btn btn-heat" to="/enquiry">Request a quote</Link>
          <a className="drawer-phone" href={CONTACT.phoneHref}>{CONTACT.phone}</a>
        </div>
      </div>
    </>
  )
}

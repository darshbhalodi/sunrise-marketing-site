import { useEffect, useRef } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import Lenis from 'lenis'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { SparkCursor } from '@/components/SparkCursor'
import Home from '@/pages/Home'
import Products from '@/pages/Products'
import Product from '@/pages/Product'
import Enquiry from '@/pages/Enquiry'
import NotFound from '@/pages/NotFound'
import { Process } from '@/pages/Process'
import Contact from '@/pages/Contact'
import About from '@/pages/About'
import MdDesk from '@/pages/MdDesk'
import { productBySlug } from '@/data/site'
import { useMedia } from '@/lib/hooks'

let lenis: Lenis | null = null

function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    lenis = new Lenis({ autoRaf: true, lerp: 0.11, anchors: { offset: -90 } })
    return () => { lenis?.destroy(); lenis = null }
  }, [enabled])
}

function useScrollOnRoute() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1))
      if (el) { setTimeout(() => (lenis ? lenis.scrollTo(el, { offset: -90 }) : el.scrollIntoView()), 60); return }
    }
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
    else window.scrollTo(0, 0)
  }, [pathname, hash])
}

/** Dark-topped pages get the light logo and nav. */
function isDark(path: string) {
  if (path === '/' || path === '/process' || path === '/about' || path === '/md-desk' || path === '/contact' || path === '/enquiry') return true
  const m = path.match(/^\/products\/(.+)$/)
  if (m) return true
  return path !== '/products'
}

export default function App() {
  const loc = useLocation()
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const first = useRef(true)
  useSmoothScroll(!reduced)
  useScrollOnRoute()
  useEffect(() => { first.current = false }, [])
  // unknown product slugs render the 404, which is dark
  const dark = isDark(loc.pathname) || (loc.pathname.startsWith('/products/') && !productBySlug(loc.pathname.split('/')[2]))

  return (
    <>
      <Header dark={dark} />
      <motion.main
        id="main"
        key={loc.pathname}
        initial={first.current || reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35, delay: 0.25 }}
      >
        <Routes location={loc}>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:slug" element={<Product />} />
          <Route path="/about" element={<About />} />
          <Route path="/md-desk" element={<MdDesk />} />
          <Route path="/process" element={<Process />} />
          <Route path="/enquiry" element={<Enquiry />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </motion.main>
      <Footer />
      {!first.current && !reduced && (
        // a sheet of hot steel slides up off the screen between pages
        <motion.div
          key={`wipe-${loc.pathname}`}
          className="wipe"
          aria-hidden="true"
          initial={{ y: '0%' }}
          animate={{ y: '-105%' }}
          transition={{ duration: 0.75, ease: [0.76, 0, 0.24, 1] }}
        />
      )}
      <SparkCursor />
    </>
  )
}

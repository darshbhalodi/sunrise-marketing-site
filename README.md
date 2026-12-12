# Sunrise Multi Steel — React site

Vite + React 19 + TypeScript, React Router, Motion, Lenis and React Three Fiber. Plain CSS, no CSS framework.

```
npm install
npm run dev        # http://localhost:5173
npm run build      # outputs dist/
```

## Where things live

- `src/data/site.ts` — all products, specs, process stages and contact details. Edit content here.
- `src/lib/heat.ts` — temperature → steel colour.
- `src/components/SteelSparks.tsx` — home hero: each product drawn as sparks sampled from its photo,
  in plain WebGL2. The cursor grinds the steel, a click strikes it, and switching product pours one
  into the next. Idea from [Particle Text](https://21st.dev/@luv-jeri_c92deb60/components/particle-text) on 21st.dev.
- `src/components/ProductShot.tsx` — a product cut out of its photo, with a heat layer masked to the steel.
  Used everywhere a product is pictured: the home product list (a large picture follows the pointer),
  the Products menu (each hovered product comes in glowing and cools), the Products page cards, the
  related products on each product page, and the 404 page.
- `src/pages/About.tsx`, `src/pages/MdDesk.tsx` and `src/styles/about.css` — the About and MD's desk pages.
  `src/components/Forge.tsx` holds their effects: poured headline type, words that heat on scroll, and
  figures stamped into billet ends. The MD's portrait is read from `public/img/md-sanjay-pan.jpg`;
  until that file exists a stamped monogram is shown.
- `src/pages/Contact.tsx` and `src/styles/contact.css` — the Contact page: a live Rajkot clock, big
  call / WhatsApp / email rows with copy buttons, and the animated route between office and plant.
- `src/pages/Enquiry.tsx` and `src/styles/enquiry.css` — the quote request: product tiles with the
  real cut-outs, size chips, a bar comparing the tonnage with one day at the plant (500 t), and a mill
  slip that fills in beside the form and is stamped on the last step. Sending still opens the buyer's
  own email or WhatsApp with the details filled in; there is no backend.
- The office address and map link live in `CONTACT` in `src/data/site.ts`.
- Home, below the rolling mill (`src/pages/Home.tsx`, styles in `src/styles/index.css`): the lab as an
  instrument screen (spectrum, tensile curve, section gauge, grade stamps; the peaks and curve are
  schematic, not readings), plant photos behind roll-up furnace doors (`GALLERY` in `site.ts`; free Unsplash
  stock photos in `public/img/plant/`, not the Wankaner plant; swap them when plant photos exist), and the MD block reusing the portrait from the MD's desk page.
- `src/pages/Process.tsx` and `src/styles/process.css` — the Process page: one heat followed down the
  page through a pinned 3D melt shop (`src/components/stage/ForgeRun.tsx`, three.js, loaded lazily):
  scrap magnet, induction furnace, ladle, caster, rolling mill, lab and cooling bed, driven by scroll.
- `public/products/` — transparent product cut-outs (large and small), written by `scripts/make-sparks.py`.
- `public/sparks/` — the spark points for each product. Rebuild with `python scripts/make-sparks.py`
  (needs numpy, scipy, Pillow and `rembg[cpu]`). The photo used for each product is listed in that script.
- `src/components/RollingMill.tsx` — pinned horizontal process section. Pinning adapted from
  [Horizontal Scroll Gallery](https://21st.dev/@pulkitxm/components/horizontal-scroll-gallery) on 21st.dev.
- `src/components/stage/` — the 3D product stage on product pages (lazy-loaded; only product pages download three.js).
  `sections.ts` holds each real cross-section (fillets, chamfers, proportions taken from the reference photos),
  `textures.ts` loads the photo textures, `heatMaterial.ts` adds the heat glow.
- `public/tex/` — surface textures cut from the product photos in `../image` (colour, roughness and
  normal maps). Rebuild after changing a photo: `python scripts/make-textures.py` (needs numpy, scipy,
  Pillow). The crop corners for each photo are at the top of that script.
- `src/styles/base.css` — design system carried over from the static 2026 site; `src/styles/index.css` — new effects.

## Motion and accessibility

Every effect checks `prefers-reduced-motion`: the hero renders a still frame, the rolling mill becomes a
stacked list (also used below 900px wide), the spark cursor and page wipe are off, and smooth scrolling is disabled.

## Deploying

It uses clean URLs (`/products/billets`), so the host must serve `index.html` for unknown paths
(Netlify `_redirects`: `/* /index.html 200`; Vercel does this automatically for Vite).

## Before launch

Same as the static site: real photos in `public/img/`, confirm specs and the 1.4 lakh MT figure,
confirm or remove the typical process temperatures, and connect the quote form to a backend if
submissions should be stored (it currently opens the visitor's email app or WhatsApp).
"# sunrise-marketing-site" 

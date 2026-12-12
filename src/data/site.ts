// Content for the whole site. Specs come from the current catalogue;
// the production team should confirm them before launch.

export const CONTACT = {
  phone: '+91 93139 22950',
  phoneHref: 'tel:+919313922950',
  wa: 'https://wa.me/919313922950',
  waNumber: '919313922950',
  email: 'info@sunrisesteel.co',
  office: '4th Floor, PAN Empire, Nana Mava Road, opp. Silver Heights Road, Karan Park, Rajkot, Gujarat 360001',
  factory: 'Survey No. 68/2P1, 68/2P2, 68/2P3 & 70 P1, Village Garida, Ta. Wankaner, Dist. Morbi, Gujarat 363621',
  officeMap: 'https://maps.app.goo.gl/x1Dj6kN72W3rDUsMA',
  factoryMap: 'https://www.google.com/maps/search/?api=1&query=Garida+Wankaner+Morbi+Gujarat',
}

export type ShapeId =
  | 'billets' | 'round-bars' | 'square-bars' | 'hexagonal-bars' | 'angles' | 'channels' | 'i-beams'

export interface Product {
  slug: ShapeId
  name: string
  one: string
  kind: 'Semi-finished' | 'Bars' | 'Structural'
  short: string
  body: string[]
  sizes?: string[]
  input?: { label: string; unit: string; min: number; max: number }
  range: string
  grades: string
  apps: string[]
}

export const PRODUCTS: Product[] = [
  {
    slug: 'billets', name: 'Billets', one: 'Billet', kind: 'Semi-finished',
    short: 'Continuous-cast square billets for forging, re-rolling and machining.',
    body: [
      'Our billets are cast on a continuous caster with imported mould tubes, which keeps section variation under 0.01%. Water flow through the mould is controlled automatically so every strand solidifies at the right rate.',
      'Billets are the starting stock for most of our own bars and sections, and we supply them to forging units and re-rolling mills that need consistent chemistry heat after heat.',
    ],
    sizes: ['100 × 100 mm', '130 × 130 mm', '160 × 160 mm', '200 × 200 mm'],
    range: '100 × 100 to 200 × 200 mm', grades: 'MS, EN8D',
    apps: ['Forging and closed-die work', 'Re-rolling into bars and sections', 'Machined machinery components', 'Beams, columns and structural members'],
  },
  {
    slug: 'round-bars', name: 'Round Bars', one: 'Round bar', kind: 'Bars',
    short: 'Hot-rolled rounds for forging stock, shafts and automotive parts.',
    body: [
      'Round bars are rolled directly from our own billets, so we control the steel from melt to finished diameter.',
      'They are used for forging stock, automobile parts, trellis and rails, and for stirrups in beams and columns on small and mid-sized construction projects.',
    ],
    input: { label: 'Diameter', unit: 'mm', min: 22, max: 130 },
    range: '22 to 130 mm diameter', grades: 'MS, EN8D',
    apps: ['Forging stock', 'Automobile parts', 'Trellis and rails', 'Stirrups for beams and columns'],
  },
  {
    slug: 'square-bars', name: 'Square Bars', one: 'Square bar', kind: 'Bars',
    short: 'Square sections that take load well, for bolts, railings and heavy units.',
    body: [
      'The geometry of a square bar handles pressure better than a round of similar size, which is why fabricators choose it for load-bearing parts.',
      'Customers use our square bars to make bolts and components, railings and gates, and frames for heavy-duty industrial units.',
    ],
    input: { label: 'Side', unit: 'mm', min: 25, max: 75 },
    range: '25 to 75 mm', grades: 'MS, EN8D',
    apps: ['Bolts and machined components', 'Railings, gates and fencing', 'Heavy-duty industrial frames'],
  },
  {
    slug: 'hexagonal-bars', name: 'Hexagonal Bars', one: 'Hex bar', kind: 'Bars',
    short: 'Six-sided bars for fasteners, shafts and marine equipment.',
    body: [
      'Hex bars give flats for spanners and chucks straight off the mill, which saves machining time for fastener and fitting makers.',
      'They are used in fasteners, shafts and marine equipment, and across mining, machinery and architectural work.',
    ],
    input: { label: 'Across flats', unit: 'mm', min: 25, max: 63 },
    range: '25 to 63 mm across flats', grades: 'MS, EN8D',
    apps: ['Fasteners, nuts and bolts', 'Shafts', 'Marine equipment', 'Machinery parts'],
  },
  {
    slug: 'angles', name: 'Angles', one: 'Angle', kind: 'Structural',
    short: 'Equal-leg L sections for towers, frames and structural supports.',
    body: [
      'Our angles are hot rolled to an equal-leg L section with a 90° root.',
      'They carry power and communication towers, bridge walkways and girders, handrails and the frames that hold cladding and utility equipment.',
    ],
    sizes: ['45 × 45 mm', '50 × 50 mm', '65 × 65 mm', '75 × 75 mm', '100 × 100 mm', '110 × 110 mm'],
    range: '45 × 45 to 110 × 110 mm', grades: 'MS',
    apps: ['Power transmission towers', 'Communication towers', 'Structural supports and frames', 'Bridge components'],
  },
  {
    slug: 'channels', name: 'Channels', one: 'Channel', kind: 'Structural',
    short: 'C sections for sheds, boilers, shipbuilding and roof trusses.',
    body: [
      "Channels work alongside I beams in warehouses and industrial buildings, as girts, studs, braces and joists that don't need a full beam's strength.",
      'They are also used for roof trusses, floor supports, boilers and shipbuilding.',
    ],
    sizes: ['75 × 40 mm', '100 × 50 mm', '125 × 65 mm', '150 × 75 mm', '200 × 75 mm'],
    range: '75 × 40 to 200 × 75 mm', grades: 'MS',
    apps: ['Factory sheds and warehouses', 'Roof trusses and floor supports', 'Boilers', 'Shipbuilding'],
  },
  {
    slug: 'i-beams', name: 'I Beams', one: 'I beam', kind: 'Structural',
    short: 'Primary beams for building frames, bridges and large structures.',
    body: [
      'The vertical web of an I beam spreads load evenly while the flanges resist bending, so it can span long distances under heavy weight.',
      'Our I beams go into building frames, industrial structures, foundations and bridge frameworks.',
    ],
    sizes: ['75 × 40 mm', '100 × 50 mm', '125 × 65 mm', '150 × 75 mm', '200 × 75 mm'],
    range: '75 × 40 to 200 × 75 mm', grades: 'MS',
    apps: ['Building frames', 'Industrial building structures', 'Bridges', 'Foundations for large structures'],
  },
]

export const productBySlug = (slug?: string) => PRODUCTS.find((p) => p.slug === slug)

export interface Step { title: string; temp: number; where: string; text: string }

// Temperatures are typical values per stage; only rolling (~1,000 °C) is from plant records.
export const STEPS: Step[] = [
  { title: 'Raw material testing', temp: 1550, where: 'Lab furnace',
    text: 'Each lot of sponge iron is melted in a 5 kg test furnace and checked on a spectrometer imported from Japan, so we know its chemistry before it goes near the main furnace.' },
  { title: 'Steel melting', temp: 1620, where: 'Steel melting shop',
    text: "The charge mix is fed into the furnace and melted under our metallurgists' watch to a homogeneous bath, low in phosphorus and sulphur. Samples are taken throughout." },
  { title: 'Ladle treatment', temp: 1590, where: 'Ladle',
    text: 'The ready heat is tapped into the ladle and purged with inert gas to float out unwanted elements before casting.' },
  { title: 'Billet casting', temp: 1250, where: 'Continuous caster',
    text: 'Steel solidifies into billets in imported mould tubes, holding section variation under 0.01%. Automatic water valves keep cooling even.' },
  { title: 'Hot rolling', temp: 1000, where: 'Rolling mill',
    text: 'Billets enter the roughing stand at around 1,000 °C and pass through the stands until they reach the ordered bar or section size.' },
  { title: 'Testing', temp: 420, where: 'Chemical and physical lab',
    text: 'Samples from finished material go back to our in-house lab for chemical and mechanical checks before the lot is cleared.' },
  { title: 'Cooling and dispatch', temp: 35, where: 'Cooling bed and yard',
    text: 'Material cools naturally on the bed for an even microstructure, is inspected, bundled and dispatched to schedule.' },
]

// Stock photos from Unsplash (Unsplash License), not the Wankaner plant: swap in plant photos when Sunrise has them.
// unsplash.com/photos/zHK__gTTTds, ChV1dmCnzRc, AQLwsHuVJFI, X6thX8FvMLA
export const GALLERY = [
  { src: '/img/plant/melt.jpg', caption: 'Melting shop, tapping into the ladle' },
  { src: '/img/plant/billet.jpg', caption: 'Hot billets on the run-out' },
  { src: '/img/plant/rolling.jpg', caption: 'Rolling mill' },
  { src: '/img/plant/sections.jpg', caption: 'Finished sections in the yard' },
]

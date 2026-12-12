/** Join class names, skipping falsy ones. */
export const cn = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ')

// Approximate colour of steel at temperature (°C), from cold steel to white heat.
const STOPS: [number, [number, number, number]][] = [
  [20, [94, 104, 109]], [420, [92, 84, 80]], [600, [122, 36, 22]], [750, [179, 42, 18]],
  [900, [224, 83, 26]], [1000, [242, 128, 26]], [1150, [255, 160, 48]], [1300, [255, 200, 100]],
  [1500, [255, 230, 168]], [1650, [255, 246, 224]],
]

export function tempRgb(t: number): [number, number, number] {
  for (let k = 1; k < STOPS.length; k++) {
    const [t1, c1] = STOPS[k]
    const [t0, c0] = STOPS[k - 1]
    if (t <= t1) {
      const f = Math.max(0, (t - t0) / (t1 - t0))
      return c0.map((v, j) => Math.round(v + (c1[j] - v) * f)) as [number, number, number]
    }
  }
  return [255, 246, 224]
}

export const tempColor = (t: number) => `rgb(${tempRgb(t).join(',')})`

export const fmtTemp = (t: number) => new Intl.NumberFormat('en-IN').format(Math.round(t / 5) * 5)

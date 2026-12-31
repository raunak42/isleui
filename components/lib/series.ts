// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

export type Point = { label: string; value: number }

/** Round steps (1, 2, 2.5, 5) so the axis reads 0 / 5,000 / 10,000 and not 0 / 4,730. */
export function axis(max: number, count = 3) {
  if (max <= 0) return [0, 1]
  const raw = max / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw)!
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}

/** Read a series at any fraction of its width, so two of different lengths can morph into each other. */
export function sample(values: number[], n: number) {
  if (values.length === 1) return Array<number>(n).fill(values[0])
  const m = tangents(values.map((v, i) => [i, v]))
  return Array.from({ length: n }, (_, i) => {
    const at = (i / (n - 1)) * (values.length - 1)
    const lo = Math.min(Math.floor(at), values.length - 2)
    const t = at - lo
    /* The same curve the finished line follows, so the end of a morph doesn't snap. */
    return (1 + 2 * t) * (1 - t) ** 2 * values[lo] + t * (1 - t) ** 2 * m[lo] + t * t * (3 - 2 * t) * values[lo + 1] + t * t * (t - 1) * m[lo + 1]
  })
}

function tangents(p: [number, number][]) {
  const slope = p.slice(1).map(([x, y], i) => (y - p[i][1]) / (x - p[i][0]))
  return p.map((_, i) => {
    if (i === 0) return slope[0]
    if (i === p.length - 1) return slope[i - 1]
    const [a, b] = [slope[i - 1], slope[i]]
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
}

/** A smooth line that never bulges past its own points, so it can't invent a peak. */
export function smooth(p: [number, number][]) {
  if (p.length < 2) return ''
  const tangent = tangents(p)
  let d = `M${p[0][0].toFixed(2)},${p[0][1].toFixed(2)}`
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1]
    const [x1, y1] = p[i]
    const h = (x1 - x0) / 3
    d += `C${(x0 + h).toFixed(2)},${(y0 + tangent[i - 1] * h).toFixed(2)} ${(x1 - h).toFixed(2)},${(y1 - tangent[i] * h).toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)}`
  }
  return d
}

/** Up or down against before, as a whole percent. Nothing to compare with gives null. */
export const change = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 100) : null)
export const sum = (n: number[]) => n.reduce((a, b) => a + b, 0)

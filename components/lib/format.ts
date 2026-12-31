// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

/** All money is integer cents. Floats never touch a total. */
export const money = (cents: number, opts: { cents?: boolean } = {}) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: opts.cents === false ? 0 : 2,
    maximumFractionDigits: opts.cents === false ? 0 : 2,
  }).format(cents / 100)

/** Split a total by whole percentages so the parts always add back up to the cent. */
export function splitCents(total: number, percents: number[]) {
  const exact = percents.map((p) => (total * p) / 100)
  const floor = exact.map(Math.floor)
  let left = total - floor.reduce((a, b) => a + b, 0)
  const order = exact
    .map((v, i) => ({ i, rest: v - Math.floor(v) }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i)
  for (const { i } of order) {
    if (left <= 0) break
    floor[i] += 1
    left -= 1
  }
  return floor
}

/** 810 -> "1:30 PM" */
export function clock(min: number, opts: { compact?: boolean } = {}) {
  const h = Math.floor(min / 60) % 24
  const m = min % 60
  const h12 = h % 12 || 12
  if (opts.compact) return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'a' : 'p'}`
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

/** 90 -> "1h 30m" */
export function span(min: number) {
  const h = Math.floor(min / 60)
  const m = min % 60
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ') || '0h'
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

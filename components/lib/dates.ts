// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

/** Days are whole numbers counted from 1970, so no clock change can ever shift one. */
export type Span = { start: number; end: number }

const DAY = 864e5
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

export const toDay = (y: number, m: number, d: number) => Math.round(Date.UTC(y, m, d) / DAY)
export function parts(day: number) {
  const t = new Date(day * DAY)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate(), /** Monday is 0. */ w: (t.getUTCDay() + 6) % 7 }
}
export const monthLength = (y: number, m: number) => parts(toDay(y, m + 1, 1) - 1).d
/** Jan 31 plus one month is Feb 28, not March 3. */
export function addMonths(day: number, n: number) {
  const { y, m, d } = parts(day)
  const at = parts(toDay(y, m + n, 1))
  return toDay(at.y, at.m, Math.min(d, monthLength(at.y, at.m)))
}
export const show = (day: number, opts: { weekday?: boolean; year?: boolean } = {}) =>
  new Date(day * DAY).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', weekday: opts.weekday ? 'short' : undefined, year: opts.year ? 'numeric' : undefined })
/** Leaves the year out only when typing the same words back would still mean the same days. */
export function showSpan({ start, end }: Span, today: number) {
  const write = (year: boolean) => (start === end ? show(start, { weekday: true, year }) : `${show(start, { year: year && parts(start).y !== parts(end).y })} to ${show(end, { year })}`)
  const back = parseSpan(write(false), today)
  return write(back?.start !== start || back.end !== end)
}

const month = (w: string) => (w.length >= 3 ? MONTHS.findIndex((m) => m.startsWith(w)) : -1)
const weekday = (w: string) => (w.length >= 3 ? WEEKDAYS.findIndex((d) => d.startsWith(w)) : -1)
const real = (y: number, m: number, d: number) => m >= 0 && m < 12 && d >= 1 && d <= monthLength(y, m)

/** One date. `after` is the other end, so "jan 12 to 20" knows which month 20 is in. */
function point(text: string, today: number, after?: number): number | null {
  const t = text.trim()
  const now = parts(today)
  if (t === 'today' || t === 'now') return today
  if (t === 'tomorrow') return today + 1
  if (t === 'yesterday') return today - 1

  const wd = weekday(t.replace(/^(next|this|on) /, ''))
  if (wd >= 0) {
    const from = after ?? today
    const ahead = (wd - parts(from).w + 7) % 7
    return from + (ahead === 0 && (after !== undefined || t.startsWith('next')) ? 7 : ahead)
  }
  const bare = t.match(/^(\d{1,2})$/)
  if (bare && after !== undefined) {
    const a = parts(after)
    const d = Number(bare[1])
    const m = d < a.d ? parts(addMonths(toDay(a.y, a.m, 1), 1)) : a
    return real(m.y, m.m, d) ? toDay(m.y, m.m, d) : null
  }

  const named = t.match(/^([a-z]+)\.? (\d{1,2})(?:,? (\d{4}))?$/) ?? t.match(/^(\d{1,2}) ([a-z]+)\.?(?:,? (\d{4}))?$/)
  const slashed = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/)
  if (!named && !slashed) return null
  const hit = (named ?? slashed)!
  const m = named ? month(/\d/.test(hit[1]) ? hit[2] : hit[1]) : Number(hit[1]) - 1
  const d = named ? Number(/\d/.test(hit[1]) ? hit[1] : hit[2]) : Number(hit[2])
  if (m < 0) return null
  if (hit[3]) {
    const y = Number(hit[3]) + (hit[3].length === 2 ? 2000 : 0)
    return real(y, m, d) ? toDay(y, m, d) : null
  }
  /* No year: whichever one is nearest, or the first one after the other end. */
  const years = [now.y - 1, now.y, now.y + 1, now.y + 2].filter((y) => real(y, m, d)).map((y) => toDay(y, m, d))
  if (after !== undefined) return years.find((x) => x >= after) ?? null
  return years.sort((a, b) => Math.abs(a - today) - Math.abs(b - today))[0] ?? null
}

/** Reads "jan 12 to 20", "next week", "last 30 days", "fri to tue", "1/12 - 1/20", "march". */
export function parseSpan(raw: string, today: number): Span | null {
  const text = raw.toLowerCase().trim().replace(/\s+/g, ' ').replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/\b(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,? (?=[a-z]{3,} \d|\d)/g, '').replace(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g, '$2/$3/$1')
  if (!text) return null
  const { y, m, w } = parts(today)

  const unit = text.match(/^(this|next|last) (week|month|year|weekend)$/)
  if (unit) {
    const by = unit[1] === 'next' ? 1 : unit[1] === 'last' ? -1 : 0
    if (unit[2] === 'week') return { start: today - w + by * 7, end: today - w + by * 7 + 6 }
    if (unit[2] === 'weekend') return { start: today - w + by * 7 + 5, end: today - w + by * 7 + 6 }
    if (unit[2] === 'year') return { start: toDay(y + by, 0, 1), end: toDay(y + by, 11, 31) }
    return { start: toDay(y, m + by, 1), end: toDay(y, m + by + 1, 1) - 1 }
  }
  const run = text.match(/^(next|last|past) (\d{1,3}) (day|week|month)s?$/)
  if (run) {
    const n = Number(run[2])
    if (!n) return null
    const away = run[3] === 'month' ? (s: number) => addMonths(today, s * n) - today : (s: number) => s * n * (run[3] === 'week' ? 7 : 1)
    return run[1] === 'next' ? { start: today, end: today + away(1) - 1 } : { start: today + away(-1) + 1, end: today }
  }
  if (month(text) >= 0) {
    const start = [y - 1, y, y + 1].map((x) => toDay(x, month(text), 1)).sort((a, b) => Math.abs(a - today) - Math.abs(b - today))[0]
    return { start, end: addMonths(start, 1) - 1 }
  }
  const one = point(text, today)
  if (one !== null) return { start: one, end: one }

  const [a, b, extra] = text.replace(/^from /, '').split(/ (?:to|until|till|through) | ?[–—] ?| - |(?<=[a-z0-9])-(?=[a-z0-9])/)
  if (!b || extra) return null
  /* "Aug 30 to Sep 2, 2025": the year at the end covers the start too. */
  const year = b.match(/[,/ ](\d{4})$/)?.[1]
  const last = year && !/\d{4}$/.test(a) ? point(b, today) : null
  const near = last === null ? null : [Number(year), Number(year) - 1].map((n) => point(/\//.test(a) ? `${a}/${n}` : `${a}, ${n}`, today)).find((d) => d !== null && d <= last)
  const start = near ?? point(a, today)
  const end = start === null ? null : point(b, today, start)
  return start === null || end === null || end < start ? null : { start, end }
}

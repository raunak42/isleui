'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check } from 'lucide-react'
import { AnimatePresence, animate, motion, useMotionValue } from 'motion/react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { apart } from './lib/email'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

type Part = { start: number; end: number; kind: 'day' | 'time' }
type Doubt = { key: 'meridiem' | 'week' | 'notime' | 'passed'; text: string; action?: string }
export type Reading = { at: Date | null; parts: Part[]; doubts: Doubt[]; problem?: { text: string; fix?: { at: number; length: number; to: string } } }
type Flip = { pm: boolean; week: boolean }

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const COUNT: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, 'half an': 0.5 }
const PARTS: Record<string, [number, number]> = { morning: [9, 0], afternoon: [14, 0], evening: [18, 0], night: [20, 0], tonight: [20, 0], lunch: [12, 30], lunchtime: [12, 30], 'first thing': [8, 30] }
const WORDS = [...DAYS, ...MONTHS, 'today', 'tonight', 'tomorrow', 'noon', 'midnight', 'morning', 'afternoon', 'evening', 'weekend']
const QUIET = new Set(['at', 'on', 'the', 'by', 'around', 'about', 'for', 'and', 'next', 'this', 'coming', 'please', 'from', 'now', 'in', 'of', 'to', 'it', 'or', 'ish', 'say'])

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const plusDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const dayName = (d: Date, now: Date) => `${cap(DAYS[d.getDay()])} ${d.getDate()} ${cap(MONTHS[d.getMonth()])}${d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ''}`
export const clockName = (d: Date) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`
const partOfDay = (h: number) => (h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : h < 21 ? 'in the evening' : 'at night')

/**
 * Reads a day and a time out of ordinary words. It never guesses quietly: where words could mean two
 * things ("at 3", "next Tuesday"), it says which it chose so the other is one press away.
 */
export function readWhen(raw: string, now: Date, flip: Flip = { pm: false, week: false }): Reading {
  const text = raw.toLowerCase()
  let work = text
  const parts: Part[] = []
  const doubts: Doubt[] = []
  const today = midnight(now)
  let date: Date | null = null, hour: number | null = null, min = 0, mer: 'am' | 'pm' | null = null, part: string | null = null, after: number | null = null, exact = false

  /* Each match is blanked out of the working copy, so a later pattern can't read the same words twice. */
  const take = (re: RegExp, kind: Part['kind'], on: (m: RegExpExecArray) => boolean | void) => {
    const m = re.exec(work)
    if (!m || on(m) === false) return false
    const lead = m[0].length - m[0].trimStart().length
    const start = m.index + lead, end = m.index + m[0].trimEnd().length
    parts.push({ start, end, kind })
    work = work.slice(0, start) + ' '.repeat(end - start) + work.slice(end)
    return true
  }

  take(/\bin\s+(\d+|half an|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty)\s*(minutes?|mins?|hours?|hrs?|days?|weeks?)\b/, 'time', (m) => {
    const n = COUNT[m[1]] ?? +m[1], u = m[2][0] === 'm' ? 'min' : m[2][0] === 'h' ? 'hour' : m[2][0] === 'd' ? 'day' : 'week'
    if (u === 'min' || u === 'hour') after = n * (u === 'hour' ? 60 : 1)
    else date = plusDays(today, n * (u === 'week' ? 7 : 1))
  })
  if (date) parts[parts.length - 1].kind = 'day'
  take(/\b(the\s+)?day after tomorrow\b/, 'day', () => { date = plusDays(today, 2) })
  take(/\b(today|tonight|tomorrow|tmrw|tmr)\b/, 'day', (m) => { date = plusDays(today, m[1].startsWith('t') && m[1] !== 'today' && m[1] !== 'tonight' ? 1 : 0); if (m[1] === 'tonight') part = 'tonight' })
  take(/\bnext week\b/, 'day', () => { date = plusDays(today, ((8 - now.getDay()) % 7) || 7) })
  take(/\b(this\s+)?weekend\b/, 'day', () => { date = plusDays(today, (6 - now.getDay() + 7) % 7) })
  take(/\bend of (the\s+)?week\b/, 'day', () => { date = plusDays(today, (5 - now.getDay() + 7) % 7); hour = 17; exact = true })
  take(/\b(end of (the\s+)?day|eod)\b/, 'time', () => { hour = 17; exact = true })
  take(/\b(?:(this|next|coming)\s+)?(monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)\b/, 'day', (m) => {
    const wd = DAYS.findIndex((d) => d.startsWith(m[2].slice(0, 3))), wk = now.getDay()
    if (m[1] === 'next') {
      /* "Next Tuesday" is the Tuesday of next week. People split on this, so the other one is offered too. */
      const nextMonday = ((8 - wk) % 7) || 7
      const main = nextMonday + ((wd + 6) % 7), other = main - 7 > 0 ? main - 7 : main + 7
      const use = flip.week ? other : main
      date = plusDays(today, use)
      const alt = plusDays(today, flip.week ? main : other)
      doubts.push({ key: 'week', text: `“Next ${cap(DAYS[wd])}” read as ${date.getDate()} ${cap(MONTHS[date.getMonth()])}`, action: `Make it ${alt.getDate()} ${cap(MONTHS[alt.getMonth()])}` })
    } else {
      const ahead = (wd - wk + 7) % 7
      date = plusDays(today, ahead === 0 && !m[1] ? 7 : ahead)
    }
  })
  const monthRe = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?'
  const onDate = (d: number, mo: number) => {
    if (d < 1 || d > 31) return false
    let at = new Date(now.getFullYear(), mo, d)
    if (at.getMonth() !== mo) return false
    if (at < today) at = new Date(now.getFullYear() + 1, mo, d)
    date = at
  }
  take(new RegExp(`\\b${monthRe}\\s+(\\d{1,2})(st|nd|rd|th)?\\b`), 'day', (m) => onDate(+m[2], MONTHS.findIndex((x) => x.startsWith(m[1].slice(0, 3)))))
  take(new RegExp(`\\b(\\d{1,2})(st|nd|rd|th)?\\s+(of\\s+)?${monthRe}`), 'day', (m) => onDate(+m[1], MONTHS.findIndex((x) => x.startsWith(m[4].slice(0, 3)))))
  take(/\b(on\s+)?the\s+(\d{1,2})(st|nd|rd|th)\b/, 'day', (m) => {
    const d = +m[2]
    if (d < 1 || d > 31) return false
    const here = new Date(now.getFullYear(), now.getMonth(), d)
    date = here >= today ? here : new Date(now.getFullYear(), now.getMonth() + 1, d)
  })

  take(/\b(noon|midday)\b/, 'time', () => { hour = 12; mer = 'pm' })
  take(/\bmidnight\b/, 'time', () => { hour = 0; mer = 'am'; exact = true })
  take(/\b(half|quarter)\s+(past|to)\s+(\d{1,2})\b/, 'time', (m) => {
    const h = +m[3]
    if (h < 1 || h > 12) return false
    hour = m[2] === 'to' ? h - 1 || 12 : h
    min = m[1] === 'half' ? 30 : m[2] === 'to' ? 45 : 15
  })
  const merOf = (s?: string) => (s ? (s[0] === 'a' ? 'am' : 'pm') : null)
  const setHour = (h: number, m: number, me: string | undefined, zero: boolean) => {
    if (h > 23 || m > 59) return false
    hour = h; min = m; mer = merOf(me)
    if (h > 12 || h === 0 || (zero && !me)) exact = true
    if (mer && h > 12) return false
  }
  if (hour === null) take(/\b(?:at\s+|@\s*)?(\d{1,2})[:.](\d{2})\s*(am|pm|a\.m\.|p\.m\.|a|p)?(?![\w])/, 'time', (m) => setHour(+m[1], +m[2], m[3], m[1].length === 2 && m[1][0] === '0'))
  if (hour === null) take(/\b(?:at\s+|@\s*)?(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.)(?![\w])/, 'time', (m) => setHour(+m[1], 0, m[2], false))
  if (hour === null) take(/\b(?:at|@|around|about)\s*(\d{1,2})\b(?!\s*(st|nd|rd|th))/, 'time', (m) => setHour(+m[1], 0, undefined, false))
  if (hour === null && date) take(/\b(\d{1,2})\b(?!\s*(st|nd|rd|th))/, 'time', (m) => (+m[1] >= 1 && +m[1] <= 12 ? setHour(+m[1], 0, undefined, false) : false))
  take(/\b(?:(?:in the|this)\s+)?(morning|afternoon|evening|night|lunchtime|lunch|first thing)\b/, 'time', (m) => {
    part = m[1]
    if (m[0].startsWith('this') && !date) date = today
  })

  /* Words it didn't use that look like a slip of something it knows. */
  let slip: Reading['problem']
  for (const w of work.matchAll(/[a-z]{3,}/g)) {
    if (QUIET.has(w[0]) || WORDS.includes(w[0])) continue
    const best = WORDS.map((k) => ({ k, d: apart(w[0], k) })).filter((x) => x.d <= (x.k.length >= 6 ? 2 : 1) && Math.abs(x.k.length - w[0].length) <= 2).sort((a, b) => a.d - b.d)[0]
    if (best) {
      const to = DAYS.includes(best.k) || MONTHS.includes(best.k) ? cap(best.k) : best.k
      slip = { text: `Did you mean “${to}”?`, fix: { at: w.index, length: w[0].length, to } }
      break
    }
  }
  if (slip) return { at: null, parts, doubts: [], problem: slip }

  if (after !== null) return { at: new Date(now.getTime() + after * 60000), parts, doubts: [] }
  if (!date && hour === null && !part) {
    return { at: null, parts, doubts: [], problem: text.trim() ? { text: 'There’s no day or time in that yet. Try “Friday at 10” or “in 2 hours”.' } : undefined }
  }

  const h = hour as number | null
  if (h !== null && !exact && !mer) {
    if (part) mer = part === 'morning' || part === 'first thing' ? 'am' : 'pm'
    else if (h === 12) mer = 'pm'
    else {
      /* A bare "3" is read the way people mean it on a working day: 7 to 11 in the morning, 12 to 6 after noon. */
      const guess = h >= 7 && h <= 11 ? 'am' : 'pm'
      mer = flip.pm ? (guess === 'am' ? 'pm' : 'am') : guess
      const other = mer === 'am' ? 'pm' : 'am'
      doubts.push({ key: 'meridiem', text: `“${h}” read as ${h} ${partOfDay(mer === 'pm' ? h + 12 : h)}`, action: `Make it ${h} ${partOfDay(other === 'pm' ? h + 12 : h)}` })
    }
  }
  let H: number, M = min
  if (h !== null) H = exact ? h : mer === 'pm' ? (h % 12) + 12 : h % 12
  else if (part) [H, M] = PARTS[part]
  else {
    H = 9; M = 0
    doubts.push({ key: 'notime', text: 'No time given, so 9:00 AM', action: 'Add a time' })
  }

  const dayGiven = !!date
  let at = new Date((date ?? today).getFullYear(), (date ?? today).getMonth(), (date ?? today).getDate(), H, M)
  if (hour === 0 && mer === 'am' && exact && !dayGiven) at = plusDays(at, 1)
  if (at <= now) {
    if (dayGiven) return { at: null, parts, doubts: [], problem: { text: `${clockName(at)} ${at.getDate() === now.getDate() ? 'today' : 'then'} has already passed. Try a later time, or tomorrow.` } }
    at = plusDays(at, 1)
    doubts.push({ key: 'passed', text: `${clockName(at)} today has passed, so it’s tomorrow` })
  }
  return { at, parts, doubts }
}

export function fromNow(at: Date, now: Date) {
  const mins = Math.round((at.getTime() - now.getTime()) / 60000)
  if (mins < 60) return `in ${mins} minute${mins === 1 ? '' : 's'}`
  const days = Math.round((midnight(at).getTime() - midnight(now).getTime()) / 86400000)
  if (days === 0) { const h = Math.round(mins / 60); return `today, in ${h} hour${h === 1 ? '' : 's'}` }
  if (days === 1) return 'tomorrow'
  if (days < 14) return `in ${days} days`
  return `in ${Math.round(days / 7)} weeks`
}

type Props = {
  /** What it's for, as a question. */
  label: string
  /** Who or what it's about, shown small above. */
  context?: string
  /** What you start with. */
  initial?: string
  /** The time to count from. Leave it out to use the real time. */
  now?: Date
  examples?: string[]
  /** What the button says before the time, like “Send”. */
  verb?: string
  onPick?: (at: Date) => void
}

/**
 * A date and time field you type into the way you'd say it. The words it understood light up as you go,
 * a calendar leaf turns to the day and a clock's hands sweep to the time, and anything it had to guess is
 * spelled out with the other reading one press away.
 */
export function FormWhen({ label, context, initial = '', now: fixed, examples = ['tomorrow at 9', 'next Tuesday at 3', 'Friday evening', 'in 2 hours'], verb = 'Schedule', onPick }: Props) {
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()
  const [now] = useState(() => fixed ?? new Date())
  const [text, setText] = useState(initial)
  const [flip, setFlip] = useState<Flip>({ pm: false, week: false })
  const [settled, setSettled] = useState(true)
  const [done, setDone] = useState<Date | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const mirror = useRef<HTMLDivElement>(null)
  const reading = useMemo(() => readWhen(text, now, flip), [text, now, flip])
  const last = useRef<Date | null>(reading.at)
  if (reading.at) last.current = reading.at
  const shown = reading.at ?? (text.trim() ? last.current : null)
  const stale = !reading.at && !!shown

  /* Mistakes wait until you pause, so half a word isn't called wrong while you're still typing it. */
  useEffect(() => {
    setSettled(false)
    const t = setTimeout(() => setSettled(true), 650)
    return () => clearTimeout(t)
  }, [text])
  useEffect(() => {
    if (!settled) return
    if (reading.at) say(`${dayName(reading.at, now)}, ${clockName(reading.at)}. ${reading.doubts.map((d) => d.text).join('. ')}`)
    else if (reading.problem) say(reading.problem.text)
  }, [settled, reading, now, say])
  /* A flip only means something for the words that caused it. */
  useEffect(() => {
    if (!reading.doubts.some((d) => d.key === 'meridiem') && flip.pm) setFlip((f) => ({ ...f, pm: false }))
    if (!reading.doubts.some((d) => d.key === 'week') && flip.week) setFlip((f) => ({ ...f, week: false }))
  }, [reading.doubts, flip])

  const sync = () => { if (mirror.current && input.current) mirror.current.style.transform = `translateX(${-input.current.scrollLeft}px)` }
  const change = (v: string) => { setText(v); setDone(null); requestAnimationFrame(sync) }
  const doubt = (d: Doubt) => {
    if (d.key === 'meridiem') setFlip((f) => ({ ...f, pm: !f.pm }))
    if (d.key === 'week') setFlip((f) => ({ ...f, week: !f.week }))
    if (d.key === 'notime') { const v = `${text.trimEnd()} at `; change(v); input.current?.focus(); requestAnimationFrame(() => input.current?.setSelectionRange(v.length, v.length)) }
  }
  const fix = (f: NonNullable<NonNullable<Reading['problem']>['fix']>) => { change(text.slice(0, f.at) + f.to + text.slice(f.at + f.length)); input.current?.focus() }
  const pick = () => { if (!reading.at) return; setDone(reading.at); onPick?.(reading.at); say(`Scheduled for ${dayName(reading.at, now)}, ${clockName(reading.at)}`) }

  const problem = settled && !reading.at ? reading.problem : undefined
  const pieces = useMemo(() => {
    const out: { s: string; kind?: Part['kind'] }[] = []
    let i = 0
    for (const p of [...reading.parts].sort((a, b) => a.start - b.start)) {
      if (p.start > i) out.push({ s: text.slice(i, p.start) })
      out.push({ s: text.slice(p.start, p.end), kind: p.kind })
      i = p.end
    }
    out.push({ s: text.slice(i) })
    return out
  }, [reading.parts, text])

  return (
    <Kit>
      <section aria-labelledby={`${id}-l`} className="mx-auto w-full max-w-[500px] px-1">
        {context && <p className="mb-1.5 text-[13px] text-ink-3">{context}</p>}
        <label id={`${id}-l`} htmlFor={`${id}-i`} className="block text-[22px] leading-7 font-semibold tracking-[-0.014em] text-ink">{label}</label>

        {/* The field. A copy of the text sits behind it, so the words it understood can be lit from underneath. */}
        <div className="relative mt-4 overflow-hidden rounded-xl bg-raised shadow-1 transition-shadow focus-within:shadow-[var(--edge),0_0_0_1.5px_var(--ink)]">
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden px-4">
            <div ref={mirror} className="flex h-full items-center text-[17px] whitespace-pre text-transparent">
              {pieces.map((p, k) => p.kind ? (
                <span key={k} className={cn('rounded-[5px] py-[3px] transition-[background-color,box-shadow] duration-300', p.kind === 'day' ? 'bg-[oklch(0.93_0.045_185)] shadow-[0_0_0_2px_oklch(0.93_0.045_185)] dark:bg-[oklch(0.36_0.055_185)] dark:shadow-[0_0_0_2px_oklch(0.36_0.055_185)]' : 'bg-[oklch(0.94_0.05_75)] shadow-[0_0_0_2px_oklch(0.94_0.05_75)] dark:bg-[oklch(0.37_0.05_70)] dark:shadow-[0_0_0_2px_oklch(0.37_0.05_70)]')}>{p.s}</span>
              ) : <span key={k}>{p.s}</span>)}
            </div>
          </div>
          <input
            ref={input}
            id={`${id}-i`}
            value={text}
            onChange={(e) => change(e.target.value)}
            onScroll={sync}
            onSelect={sync}
            onKeyDown={(e) => { if (e.key === 'Enter') pick() }}
            placeholder="Try “next Tuesday at 3”"
            autoComplete="off"
            spellCheck={false}
            aria-describedby={`${id}-r`}
            aria-invalid={!!problem || undefined}
            className="relative block h-[52px] w-full bg-transparent px-4 text-[17px] text-ink outline-none"
          />
        </div>

        <AnimatePresence initial={false}>
          {!text.trim() && (
            <Fold key="ex" bleed>
              <div className="flex flex-wrap gap-1.5 pt-3">
                {examples.map((x) => (
                  <button key={x} type="button" onClick={() => { change(x); input.current?.focus() }} className="press h-7 rounded-full bg-sunken px-3 text-[12.5px] text-ink-2 shadow-[inset_0_0_0_1px_var(--line)] hover:bg-hover hover:text-ink">{x}</button>
                ))}
              </div>
            </Fold>
          )}
        </AnimatePresence>

        {/* The desk: a calendar leaf and a clock, both turned to what you typed. */}
        <div id={`${id}-r`} className="mt-5 rounded-2xl bg-sunken px-5 pt-7 pb-6 shadow-[inset_0_0_0_1px_var(--line)]">
          <div className={cn('flex items-center justify-center gap-7 transition-opacity duration-300 sm:gap-10', (stale || !shown) && 'opacity-40')}>
            {/* With nothing typed yet, the desk simply shows now. */}
            <Leaf at={shown ?? now} still={still} />
            <Clock at={shown ?? now} still={still} />
          </div>
          <div className={cn('mt-6 text-center transition-opacity duration-300', stale && 'opacity-40')}>
            <p className="nums text-[19px] leading-6 font-semibold tracking-[-0.01em] text-balance text-ink">
              <Swap id={shown ? `${dayName(shown, now)} ${clockName(shown)}` : 'none'} align="center">
                {shown ? <>{dayName(shown, now)}<span className="text-ink-3">, </span>{clockName(shown)}</> : <span className="text-ink-3">Type a day and a time</span>}
              </Swap>
            </p>
            <p className="mt-1 nums text-[13px] text-ink-3">
              <Swap id={shown ? fromNow(shown, now) : 'none'} align="center">{shown ? fromNow(shown, now) : 'It works out the rest'}</Swap>
            </p>
          </div>
        </div>

        <div aria-live="off">
          <AnimatePresence initial={false}>
            {problem && (
              <Fold key={`p-${problem.text}`}>
                <p className="flex flex-wrap items-baseline gap-x-2 pt-3.5 text-[13.5px] leading-5 text-bad">
                  {problem.text}
                  {problem.fix && (
                    <button type="button" onClick={() => fix(problem.fix!)} className="press font-medium text-ink underline decoration-line-2 underline-offset-[3px] hover:decoration-ink">
                      Use “{problem.fix.to}”
                    </button>
                  )}
                </p>
              </Fold>
            )}
            {reading.at && reading.doubts.map((d) => (
              <Fold key={d.key}>
                <p className="flex flex-wrap items-baseline gap-x-2 pt-3.5 text-[13.5px] leading-5 text-ink-2">
                  <Swap id={d.text}>{d.text}.</Swap>
                  {d.action && (
                    <button type="button" onClick={() => doubt(d)} className="press font-medium text-ink underline decoration-line-2 underline-offset-[3px] hover:decoration-ink">
                      <Swap id={d.action}>{d.action}</Swap>
                    </button>
                  )}
                </p>
              </Fold>
            ))}
          </AnimatePresence>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <AnimatePresence initial={false}>
            {done && (
              <motion.span initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease }} className="text-[13px] text-ink-3">
                <button type="button" onClick={() => setDone(null)} className="press font-medium text-ink-2 hover:text-ink">Undo</button>
              </motion.span>
            )}
          </AnimatePresence>
          <Button variant="solid" onClick={pick} disabled={!reading.at || !!done} className={cn('min-w-[148px]', done && 'disabled:opacity-100')}>
            <Swap id={done ? 'done' : 'go'} align="center">
              {done ? <span className="inline-flex items-center gap-1.5"><Check className="size-3.5" strokeWidth={2.4} aria-hidden /> Scheduled</span> : verb}
            </Swap>
          </Button>
        </div>
        {region}
      </section>
    </Kit>
  )
}

const shortMonth = (d: Date) => cap(MONTHS[d.getMonth()]).slice(0, 3)

/** A tear-off calendar leaf. When the day changes, the old leaf lifts over the binding and the new one is underneath. */
function Leaf({ at, still }: { at: Date | null; still: boolean }) {
  const key = at ? `${at.getFullYear()}-${at.getMonth()}-${at.getDate()}` : 'none'
  return (
    <div className="relative h-[116px] w-[100px] [perspective:600px]" aria-hidden>
      {/* The pad under the leaf, a couple of sheets thick. */}
      <div className="absolute inset-x-[3px] top-[6px] -bottom-[4px] rounded-[12px] bg-raised shadow-1" />
      <div className="absolute inset-x-[1.5px] top-[3px] -bottom-[2px] rounded-[12px] bg-raised shadow-1" />
      <AnimatePresence initial={false}>
        <motion.div
          key={key}
          className="absolute inset-0 flex origin-top flex-col overflow-hidden rounded-[12px] bg-raised shadow-2 [backface-visibility:hidden]"
          initial={{ opacity: still ? 0 : 1, zIndex: 1 }}
          animate={{ opacity: 1, rotateX: 0, zIndex: 1 }}
          exit={still ? { opacity: 0, transition: { duration: 0.15 } } : { rotateX: 105, opacity: [1, 1, 0], zIndex: 2, transition: { duration: 0.5, ease: [0.45, 0, 0.25, 1], opacity: { times: [0, 0.75, 1], duration: 0.5 } } }}
        >
          <div className="flex h-[30px] shrink-0 items-center justify-center bg-[oklch(0.7_0.075_188)] text-[12px] font-semibold tracking-[0.06em] text-white uppercase dark:bg-[oklch(0.5_0.07_188)]">
            {at ? shortMonth(at) : '—'}
          </div>
          <div className="flex flex-1 flex-col items-center justify-center">
            <span className="nums text-[44px] leading-[44px] font-semibold tracking-[-0.03em] text-ink">{at ? at.getDate() : ''}</span>
            <span className="mt-1 text-[12px] font-medium text-ink-3">{at ? cap(DAYS[at.getDay()]).slice(0, 3) : ''}</span>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/** A clock face. Its hands take the short way round to the new time, so 3 to 4 is a nudge, not a full turn. */
function Clock({ at, still }: { at: Date | null; still: boolean }) {
  const h = at ? at.getHours() % 12 + at.getMinutes() / 60 : 10 + 10 / 60
  const m = at ? at.getMinutes() : 10
  const hour = useMotionValue(h * 30), minute = useMotionValue(m * 6)
  useEffect(() => {
    const go = (mv: typeof hour, to: number) => {
      const from = mv.get(), d = ((((to - from) % 360) + 540) % 360) - 180
      if (still) { mv.set(from + d); return }
      return animate(mv, from + d, { type: 'spring', visualDuration: 0.6, bounce: 0.12 })
    }
    const a = go(hour, h * 30), b = go(minute, m * 6)
    return () => { a?.stop(); b?.stop() }
  }, [h, m, still, hour, minute])
  return (
    <div className="relative size-[116px] rounded-full bg-raised shadow-2" aria-hidden>
      <svg viewBox="0 0 116 116" className="absolute inset-0">
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="58" y1={i % 3 ? 11 : 10} x2="58" y2={i % 3 ? 15 : 18} stroke="var(--ink)" strokeOpacity={i % 3 ? 0.22 : 0.55} strokeWidth={i % 3 ? 1.5 : 2} strokeLinecap="round" transform={`rotate(${i * 30} 58 58)`} />
        ))}
      </svg>
      <motion.div className="absolute top-1/2 left-1/2 h-[30px] w-[4px] origin-bottom rounded-full bg-ink" style={{ x: '-50%', y: '-100%', rotate: hour }} />
      <motion.div className="absolute top-1/2 left-1/2 h-[42px] w-[2.5px] origin-bottom rounded-full bg-ink" style={{ x: '-50%', y: '-100%', rotate: minute }} />
      <div className="absolute top-1/2 left-1/2 size-[9px] -translate-1/2 rounded-full bg-[oklch(0.72_0.11_70)] shadow-[0_0_0_2px_var(--raised)]" />
    </div>
  )
}

'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowUp, Check, Clock3, Layers } from 'lucide-react'
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { clock as clock12 } from './lib/format'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

export type Teammate = {
  id: string
  name: string
  role: string
  city: string
  /** An IANA zone, like "Europe/Lisbon". Their clock, sky and hours all come from it, summer time included. */
  zone: string
  /** Working hours in their own time, as minutes after midnight. */
  hours: [number, number]
  /** Days they work, 0 is Sunday. Monday to Friday if left out. */
  days?: number[]
  /** How soon they tend to answer during their hours, as in “20 minutes”. */
  replies: string
  /** The last thing you made together, and how many there have been. */
  together: { count: number; last: string; ago: string }
}
type Props = {
  people: Teammate[]
  initial?: string
  /** Send now, or at the start of their next working hours. Reject to say it didn’t go. */
  onSend?: (to: Teammate, text: string, at: 'now' | Date) => void | Promise<void>
}

const DAY = 1440
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const first = (name: string) => name.split(' ')[0]
const clock = (min: number) => clock12(min).replace(' AM', '\u00a0am').replace(' PM', '\u00a0pm')

/** Their wall clock right now: minutes after midnight, weekday, and how far they are from you. */
function local(zone: string, at: number) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(at).map((p) => [p.type, p.value]))
  const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute)
  const mine = new Date(at)
  const here = Date.UTC(mine.getFullYear(), mine.getMonth(), mine.getDate(), mine.getHours(), mine.getMinutes())
  return { min: +parts.hour * 60 + +parts.minute, day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday), ahead: Math.round((wall - here) / 60000) }
}

/** Where someone is in their week, said plainly, and when a message would reach them. */
function status(p: Teammate, at: number) {
  const { min, day, ahead } = local(p.zone, at)
  const [start, end] = p.hours
  const days = p.days ?? [1, 2, 3, 4, 5]
  const name = first(p.name)
  const works = days.includes(day)
  if (works && min >= start && min < end) return { working: true, text: `${name} is working now and usually replies within ${p.replies}.`, ahead, min, day, wait: 0, reach: '', button: '' }
  let d = works && min < start ? 0 : 1
  while (!days.includes((day + d) % 7) && d < 8) d++
  const wait = d * DAY + start - min
  const next = WEEKDAYS[(day + d) % 7]
  const reach = d === 0 ? `at ${clock(start)}` : d === 1 ? `tomorrow at ${clock(start)}` : `on ${next} at ${clock(start)}`
  const button = d < 2 ? `Send at ${clock(start)}` : `Send ${next} ${clock(start)}`
  const soon = wait < 60 ? `${wait}\u00a0minutes` : wait < DAY ? `${Math.round(wait / 60)}\u00a0hours` : `${Math.round(wait / DAY)}\u00a0days`
  const text = !works ? `It’s ${WEEKDAYS[day]} for ${name}. Back ${d === 1 ? 'tomorrow' : next} at ${clock(start)},\u00a0in ${soon}.`
    : min < start ? `It’s early for ${name}. Starts at ${clock(start)},\u00a0in ${soon}.`
    : `${name} finished at ${clock(end)}. Back ${d === 1 ? 'tomorrow' : next} at ${clock(start)},\u00a0in ${soon}.`
  return { working: false, text, ahead, min, day, wait, reach, button }
}

const apart = (ahead: number) => {
  if (Math.abs(ahead) < 30) return 'Same time as you'
  const h = Math.abs(ahead) / 60
  const n = Number.isInteger(h) ? `${h}` : h.toFixed(1)
  return `${n} hour${h === 1 ? '' : 's'} ${ahead > 0 ? 'ahead of' : 'behind'} you`
}
const partOfDay = (min: number) => (min < 300 ? 'before dawn' : min < 720 ? 'morning' : min < 1020 ? 'afternoon' : min < 1260 ? 'evening' : 'night')

/* The sky over the course of a day, as [hour, top, horizon, sea, how dark the type on it should be]. Soft, never neon. */
const SKY: [number, string, string, string, number][] = [
  [0, '#0e1631', '#27305a', '#0b1226', 0],
  [4.6, '#1a2148', '#46457a', '#131b38', 0],
  [6.1, '#4e5c94', '#eaa99a', '#3c4972', 0],
  [7.6, '#8db3dc', '#f6d3bd', '#86aac4', 1],
  [10, '#86bfe7', '#def0f4', '#93cdd2', 1],
  [14.5, '#80b7e3', '#d9ecf3', '#8cc6cf', 1],
  [17.2, '#8cacd6', '#f4d8bf', '#8aa9c4', 1],
  [18.6, '#5d69a4', '#f2a68f', '#4e5b8c', 0],
  [19.8, '#2f3567', '#a77ca1', '#262d56', 0],
  [21.2, '#141c3e', '#33396a', '#0f1531', 0],
  [24, '#0e1631', '#27305a', '#0b1226', 0],
]
const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16))
const mix = (a: string, b: string, t: number) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(' ')})` }
const smooth = (t: number) => t * t * (3 - 2 * t)
function sky(h: number) {
  const hour = ((h % 24) + 24) % 24
  const i = SKY.findIndex((k) => k[0] > hour) - 1
  const [a, b] = [SKY[i], SKY[i + 1]]
  const t = smooth((hour - a[0]) / (b[0] - a[0]))
  return { top: mix(a[1], b[1], t), horizon: mix(a[2], b[2], t), sea: mix(a[3], b[3], t), ink: a[4] + (b[4] - a[4]) * t }
}
/* Sun from 6:30 to 19:30, moon the rest. Both rise out of the sea and set into it. */
const RISE = 6.5, SET = 19.5
function orb(h: number) {
  const hour = ((h % 24) + 24) % 24
  const day = hour >= RISE - 0.6 && hour <= SET + 0.6
  const t = day ? (hour - RISE) / (SET - RISE) : (((hour - SET + 24) % 24)) / (24 - SET + RISE)
  return { day, x: 50 + t * 42, lift: Math.sin(Math.PI * Math.min(1, Math.max(0, t))) }
}

/**
 * A teammate’s card, with the sky over them right now. It says what the usual cards leave out: whether they’re
 * working, when a message would reach them, and it offers to send it for the start of their day instead of their night.
 * Switching people runs the sky through the hours between you.
 */
export function PeopleCard({ people, initial, onSend }: Props) {
  const [id, setId] = useState(initial ?? people[0].id)
  const [now, setNow] = useState(() => Date.now())
  const [writing, setWriting] = useState(false)
  const [text, setText] = useState('')
  const [sent, setSent] = useState<Record<string, { at: string; text: string } | undefined>>({})
  const [busy, setBusy] = useState(false)
  const [say, region] = useAnnouncer()
  const still = useStill()
  const tabs = useRef(new Map<string, HTMLButtonElement>())
  const field = useRef<HTMLTextAreaElement>(null)
  const uid = useId()
  const p = people.find((x) => x.id === id) ?? people[0]
  const s = status(p, now)

  /* Ticks on the minute, so the clock is never a minute behind. */
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const tick = () => { setNow(Date.now()); t = setTimeout(tick, 60000 - (Date.now() % 60000) + 20) }
    t = setTimeout(tick, 60000 - (Date.now() % 60000) + 20)
    return () => clearTimeout(t)
  }, [])

  /* The sky runs the short way round to the next person’s hour, so the clock can be read the whole way. */
  const hour = useMotionValue(s.min / 60)
  useEffect(() => {
    const to = s.min / 60
    const from = hour.get()
    const delta = ((to - from + 36) % 24) - 12
    if (Math.abs(delta) < 0.02) return
    if (still) { hour.jump(to); return }
    const run = animate(hour, from + delta, { duration: 0.6 + Math.min(0.7, Math.abs(delta) * 0.06), ease })
    return () => run.stop()
  }, [s.min, still, hour])

  const choose = (to: string) => {
    if (to === id) return
    setId(to); setWriting(false); setText('')
    const q = people.find((x) => x.id === to)!
    say(`${q.name}. ${status(q, now).text}`)
  }
  const keys = (e: React.KeyboardEvent) => {
    const i = people.findIndex((x) => x.id === id)
    const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? people.length - 1 : -1
    if (j === -1) return
    e.preventDefault()
    const q = people[(j + people.length) % people.length]
    choose(q.id)
    tabs.current.get(q.id)?.focus()
  }
  const send = async (later: boolean) => {
    const body = text.trim()
    if (!body || busy) return
    setBusy(true)
    try {
      await onSend?.(p, body, later ? new Date(now + s.wait * 60000) : 'now')
      const at = later ? `${s.reach} in ${p.city}` : ''
      setSent((m) => ({ ...m, [p.id]: { at, text: body } }))
      setWriting(false); setText('')
      say(later ? `Will reach ${first(p.name)} ${at}` : `Sent to ${first(p.name)}`)
    } catch {
      say('That didn’t send. Your message is still here')
    } finally { setBusy(false) }
  }
  const done = sent[p.id]

  return (
    <Kit>
      <div className="flex w-full max-w-[420px] flex-col items-center gap-5">
        <section aria-labelledby={`${uid}-name`} className="w-full overflow-hidden rounded-[22px] bg-surface shadow-2">
          <Sky hour={hour} still={still} minute={s.min % 60} where={`${WEEKDAYS[s.day]} · ${p.city}`} />
          <div className="relative px-6 pb-5">
            <div className="-mt-9 flex items-end justify-between gap-3">
              <span className="rounded-full bg-surface p-1">
                <Swap id={p.id}><Avatar name={p.name} size={68} /></Swap>
              </span>
              <span className="mb-1 inline-flex items-center gap-1.5 text-[12.5px] text-ink-3">
                <Clock3 aria-hidden className="size-3.5" />
                <Swap id={apart(s.ahead)} align="end">{apart(s.ahead)}</Swap>
              </span>
            </div>
            <Swap id={p.id} className="mt-3 w-full">
              <div className="w-full">
                <h3 id={`${uid}-name`} className="text-[20px] font-semibold tracking-[-0.01em]">{p.name}</h3>
                <p className="text-ink-2">{p.role} · {p.city}</p>
              </div>
            </Swap>
            <Swap id={`${p.id}${s.text}${done?.text ?? ''}`} className="mt-4 w-full">
              <p className="flex min-h-10 items-start gap-2.5">
                {done ? <Check aria-hidden className="mt-[3px] size-3.5 shrink-0 text-ok" strokeWidth={2.5} /> : <span aria-hidden className={cn('mx-[3px] mt-[7px] size-2 shrink-0 rounded-full', s.working ? 'bg-ok' : 'bg-line-2')} />}
                <span className="text-pretty">{done ? (done.at ? `Your message will reach ${first(p.name)} ${done.at}.` : `Sent. ${first(p.name)} usually replies within ${p.replies}.`) : s.text}</span>
              </p>
            </Swap>
            <Swap id={`${p.id}t`} className="mt-3 w-full">
              <p className="flex items-start gap-2 text-[13px] text-ink-2">
                <Layers aria-hidden className="mt-0.5 size-3.5 shrink-0 text-ink-3" />
                <span className="text-pretty">You’ve made {p.together.count} things together, most recently <span className="text-ink">{p.together.last}</span>, {p.together.ago.replace(' ', '\u00a0')}.</span>
              </p>
            </Swap>

            <AnimatePresence initial={false} mode="popLayout">
              {writing ? (
                <Fold key="write" bleed>
                  <form className="pt-4 pb-1" onSubmit={(e) => { e.preventDefault(); void send(!s.working) }}>
                    <label htmlFor={`${uid}-msg`} className="sr-only">Message to {p.name}</label>
                    <textarea
                      id={`${uid}-msg`}
                      ref={field}
                      value={text}
                      rows={2}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(!s.working) }
                        if (e.key === 'Escape') { e.preventDefault(); setWriting(false) }
                      }}
                      placeholder={`Write to ${first(p.name)}`}
                      className="block w-full resize-none rounded-xl bg-sunken px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--line)] outline-none transition-shadow duration-150 focus:shadow-[inset_0_0_0_1.5px_var(--line-2)]"
                    />
                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                      <Button variant="ghost" className="max-[420px]:flex-1" onClick={() => setWriting(false)}>Cancel</Button>
                      {!s.working && <Button variant="soft" className="max-[420px]:flex-1" disabled={!text.trim() || busy} onClick={() => void send(false)}>Send now</Button>}
                      <Button type="submit" variant="solid" className="max-[420px]:order-first max-[420px]:h-9 max-[420px]:w-full" disabled={!text.trim() || busy}>
                        {s.working ? <>Send <ArrowUp aria-hidden className="size-3.5" /></> : s.button}
                      </Button>
                    </div>
                  </form>
                </Fold>
              ) : (
                <Fold key="act" bleed>
                  <div className="flex items-center gap-2 pt-5 pb-1">
                    <Button variant="solid" className="h-9 flex-1 rounded-[10px] text-[13.5px]" onClick={() => { setWriting(true); requestAnimationFrame(() => field.current?.focus()) }}>
                      Message {first(p.name)}
                    </Button>
                  </div>
                </Fold>
              )}
            </AnimatePresence>
          </div>
        </section>

        <div role="tablist" aria-label="Team" onKeyDown={keys} className="flex items-center gap-2">
          {people.map((q) => (
            <Face key={q.id} q={q} on={q.id === id} now={now} onPick={() => choose(q.id)} tab={(el) => { if (el) tabs.current.set(q.id, el); else tabs.current.delete(q.id) }} />
          ))}
        </div>
        {region}
      </div>
    </Kit>
  )
}

function Face({ q, on, now, onPick, tab }: { q: Teammate; on: boolean; now: number; onPick: () => void; tab: (el: HTMLButtonElement | null) => void }) {
  const { min } = local(q.zone, now)
  const c = sky(min / 60)
  return (
    <button
      ref={tab}
      role="tab"
      type="button"
      aria-selected={on}
      tabIndex={on ? 0 : -1}
      aria-label={`${q.name}, ${clock(min)} in ${q.city}`}
      onClick={onPick}
      className={cn('press group relative flex items-center gap-2 rounded-full py-1 pr-3 pl-1 transition-[background-color,box-shadow] duration-150', on ? 'bg-surface shadow-1' : 'hover:bg-hover')}
    >
      <span className="relative">
        <Avatar name={q.name} size={28} className={cn('transition-opacity duration-150', !on && 'opacity-80 group-hover:opacity-100')} />
        <span aria-hidden className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-[var(--surface)]" style={{ background: `linear-gradient(${c.top}, ${c.horizon})` }} />
      </span>
      <span className={cn('nums text-[12.5px] whitespace-nowrap transition-colors duration-150 max-[420px]:hidden', on ? 'text-ink' : 'text-ink-2')}>{clock(min)}</span>
    </button>
  )
}

const STARS = [[8, 14], [17, 31], [26, 9], [34, 22], [46, 12], [55, 28], [63, 8], [71, 19], [79, 33], [88, 11], [93, 25], [40, 36], [12, 40], [67, 40]]

/** The sky over them now. Everything in it hangs off one number, the hour, so a change of person is one smooth sweep. */
function Sky({ hour, still, minute, where }: { hour: MotionValue<number>; still: boolean; minute: number; where: string }) {
  const back = useTransform(hour, (h) => { const c = sky(h); return `linear-gradient(180deg, ${c.top} 0%, ${c.horizon} 100%)` })
  const sea = useTransform(hour, (h) => { const c = sky(h); return `linear-gradient(180deg, ${c.horizon} 0%, ${c.sea} 34%, ${c.sea} 100%)` })
  const ink = useTransform(hour, (h) => mix('#ffffff', '#1d2a44', sky(h).ink))
  const soft = useTransform(hour, (h) => (sky(h).ink > 0.5 ? 'rgb(29 42 68 / 0.68)' : 'rgb(255 255 255 / 0.74)'))
  const left = useTransform(hour, (h) => `${orb(h).x}%`)
  const top = useTransform(hour, (h) => `${66 - orb(h).lift * 50}%`)
  const isDay = useTransform(hour, (h) => (orb(h).day ? 1 : 0))
  const glow = useTransform(hour, (h) => { const o = orb(h); return o.day ? Math.min(1, 0.35 + o.lift) : 0.92 })
  const halo = useTransform(isDay, (d) => (d ? '0 0 36px 12px rgb(255 226 190 / 0.45)' : '0 0 28px 6px rgb(214 222 255 / 0.22), inset -5px -3px 0 0 rgb(196 204 232 / 0.55)'))
  const shine = useTransform(hour, (h) => { const o = orb(h); return (o.day ? 0.55 : 0.28) * Math.min(1, o.lift * 3) })
  const stars = useTransform(hour, (h) => 1 - Math.min(1, sky(h).ink * 1.6 + (orb(h).day ? 0.5 : 0)))
  const clouds = useTransform(hour, (h) => 0.25 + sky(h).ink * 0.55)
  const sun = useTransform(hour, (h) => { const o = orb(h); const warm = 1 - o.lift; return o.day ? mix('#fff7e6', '#ffc38f', smooth(Math.min(1, warm * 1.3))) : '#eef0fb' })
  const size = useTransform(isDay, (d) => (d ? 30 : 22))

  /* The clock reads the sweep as it runs, hour by hour, then settles on the real time. */
  const [shown, setShown] = useState(() => hour.get())
  useMotionValueEvent(hour, 'change', setShown)
  const h = ((shown % 24) + 24) % 24
  const [time, ampm] = clock(Math.floor(h) * 60 + minute).split('\u00a0')
  const part = partOfDay(Math.floor(h) * 60)

  return (
    <motion.div aria-hidden className="relative h-[200px] overflow-hidden max-[420px]:h-[176px]" style={{ background: back }}>
      <motion.div className="absolute inset-0" style={{ opacity: stars }}>
        {STARS.map(([x, y], i) => <span key={i} className="absolute size-[2px] rounded-full bg-white" style={{ left: `${x}%`, top: `${y}%`, opacity: 0.5 + (i % 3) * 0.2 }} />)}
      </motion.div>
      <motion.div className="absolute inset-0" style={{ opacity: clouds }}>
        <span className={cn('absolute top-[22%] left-[52%] h-6 w-40 rounded-full bg-white/70 blur-[14px]', !still && 'animate-[pc-drift_70s_linear_infinite_alternate]')} />
        <span className={cn('absolute top-[38%] left-[8%] h-4 w-28 rounded-full bg-white/60 blur-[12px]', !still && 'animate-[pc-drift_90s_linear_infinite_alternate-reverse]')} />
      </motion.div>
      <motion.span className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left, top, width: size, height: size, background: sun, opacity: glow, boxShadow: halo }} />
      {/* The sea sits over the sun, so it rises out of the water and sets into it. */}
      <motion.div className="absolute inset-x-0 bottom-0 h-[34%]" style={{ background: sea }}>
        <motion.span className={cn('absolute top-0 h-full w-9 -translate-x-1/2 rounded-full blur-[7px]', !still && 'animate-[pc-shimmer_5s_ease-in-out_infinite]')} style={{ left, opacity: shine, background: 'linear-gradient(180deg, rgb(255 240 215 / 0.95), rgb(255 240 215 / 0))' }} />
        <span className="absolute inset-x-0 top-0 h-px bg-white/20" />
      </motion.div>
      <div className="absolute top-5 left-6 right-6">
        <motion.p className="nums flex items-baseline gap-1.5 leading-none" style={{ color: ink }}>
          <span className="text-[44px] font-semibold tracking-[-0.03em]">{time}</span>
          <span className="text-[15px] font-medium">{ampm.toLowerCase()}</span>
        </motion.p>
        <motion.p className="mt-2 text-[13px] font-medium" style={{ color: soft }}>
          {where.replace(' · ', `${part === 'before dawn' ? ',' : ''} ${part} · `)}
        </motion.p>
      </div>
      <style>{`@keyframes pc-drift{to{transform:translateX(-36px)}}@keyframes pc-shimmer{50%{transform:translateX(-50%) scaleX(.7);}}`}</style>
    </motion.div>
  )
}


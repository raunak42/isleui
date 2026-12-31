'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowUpRight } from 'lucide-react'
import { motion, useInView } from 'motion/react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

/** One way of getting here: where you’d start, how long it takes, and the path on the map (in its 600 × 450 drawing). */
export type Way = { id: string; label: string; from: string; minutes: number; path: string; start: [number, number] }
/** Opening hours per weekday, 0 is Sunday. Hours are in the place’s own time zone. */
export type Hours = Record<number, [number, number] | null>
type Props = {
  title: string
  line: string
  name: string
  address: string[]
  zone: string
  hours: Hours
  ways: Way[]
  door: [number, number]
  contact: { label: string; href: string }[]
  directions: string
}

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const at = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

/** Where the place is in its week right now, in its own time zone, whatever the visitor’s clock says. */
function nowIn(zone: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZone: zone }).formatToParts(new Date()).map((p) => [p.type, p.value]))
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday), hour: +parts.hour + +parts.minute / 60 }
}
function status(hours: Hours, zone: string) {
  const { day, hour } = nowIn(zone)
  const today = hours[day]
  if (today && hour >= today[0] && hour < today[1]) {
    const left = today[1] - hour
    return { open: true, day, text: left <= 1 ? `Open, closing at ${at(today[1])}` : `Open now, until ${at(today[1])}` }
  }
  if (today && hour < today[0]) return { open: false, day, text: `Closed now. Opens at ${at(today[0])} today` }
  for (let i = 1; i <= 7; i++) {
    const d = (day + i) % 7, h = hours[d]
    if (h) return { open: false, day, text: `Closed now. Opens ${i === 1 ? 'tomorrow' : DAY[d]} at ${at(h[0])}` }
  }
  return { open: false, day, text: 'Closed' }
}
/** Days with the same hours sit on one line, the way a sign on a door does it. */
function rows(hours: Hours) {
  const order = [1, 2, 3, 4, 5, 6, 0], out: { days: number[]; h: [number, number] | null }[] = []
  for (const d of order) {
    const last = out[out.length - 1], h = hours[d]
    if (last && JSON.stringify(last.h) === JSON.stringify(h)) last.days.push(d)
    else out.push({ days: [d], h })
  }
  return out
}

/**
 * A contact section for a place people visit. Instead of an embedded map with a hundred labels, a calm
 * drawing of the few streets that matter, and opening hours said in words: open now and until when, or
 * when it opens next, in the place’s own time. Pick how you’re coming and the route draws itself to the door.
 */
export function PartContact({ title, line, name, address, zone, hours, ways, door, contact, directions }: Props) {
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()
  const [way, setWay] = useState(0)
  const [st, setSt] = useState(() => status(hours, zone))
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const map = useRef<HTMLDivElement>(null)
  const seen = useInView(map, { amount: 0.2 })
  useEffect(() => { const t = setInterval(() => setSt(status(hours, zone)), 30000); return () => clearInterval(t) }, [hours, zone])
  const w = ways[way]

  const pick = (i: number) => { setWay(i); const v = ways[i]; say(`${v.label}: ${v.minutes} minutes from ${v.from}`) }
  const keys = (e: KeyboardEvent, i: number) => {
    const n = ways.length, to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : -1
    if (to < 0) return
    e.preventDefault(); pick(to); tabs.current[to]?.focus()
  }

  return (
    <Kit>
      <section
        aria-labelledby={`${id}-h`}
        className="bg-bg px-8 py-24 max-md:px-5 max-sm:px-4 max-sm:py-16 [--land:oklch(0.968_0.012_92)] [--block:oklch(0.945_0.014_88)] [--street:oklch(1_0_0)] [--water:oklch(0.87_0.05_205)] [--water-2:oklch(0.82_0.06_208)] [--park:oklch(0.91_0.05_145)] [--route:oklch(0.52_0.11_235)] dark:[--land:oklch(0.235_0.01_240)] dark:[--block:oklch(0.255_0.011_240)] dark:[--street:oklch(0.315_0.01_240)] dark:[--water:oklch(0.31_0.04_218)] dark:[--water-2:oklch(0.28_0.045_220)] dark:[--park:oklch(0.3_0.035_150)] dark:[--route:oklch(0.8_0.1_225)]"
      >
        <div className="mx-auto grid max-w-[1120px] grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-center gap-14 max-md:grid-cols-1 max-md:gap-10">
          <div>
            <h2 id={`${id}-h`} className="text-[clamp(34px,5vw,56px)] leading-[1.03] font-semibold tracking-[-0.035em] text-balance">{title}</h2>
            <p className="mt-4 max-w-[40ch] text-[17px] leading-7 text-pretty text-ink-2">{line}</p>

            <div className="mt-9">
              <p className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.01em]">
                <span aria-hidden className="relative flex size-2.5">
                  {st.open && !still && <span className="absolute inset-0 animate-ping rounded-full bg-ok opacity-40 [animation-duration:2.4s]" />}
                  <span className={cn('relative size-2.5 rounded-full', st.open ? 'bg-ok' : 'bg-ink-3')} />
                </span>
                {st.text}
              </p>
              <dl className="mt-4 grid max-w-[300px] grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-[14px] nums">
                {rows(hours).map((r) => {
                  const today = r.days.includes(st.day)
                  const label = r.days.length > 2 ? `${DAY[r.days[0]].slice(0, 3)} – ${DAY[r.days[r.days.length - 1]].slice(0, 3)}` : r.days.map((d) => DAY[d].slice(0, 3)).join(', ')
                  return (
                    <div key={label} className="contents">
                      <dt className={cn(today ? 'font-medium text-ink' : 'text-ink-2')}>{label}{today && <span className="sr-only"> (today)</span>}</dt>
                      <dd className={cn('text-right', today ? 'font-medium text-ink' : 'text-ink-2')}>{r.h ? `${at(r.h[0])} – ${at(r.h[1])}` : 'Closed'}</dd>
                    </div>
                  )
                })}
              </dl>
            </div>

            <address className="mt-8 text-[15px] leading-6 not-italic text-ink">
              {address.map((l) => <span key={l} className="block">{l}</span>)}
              <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {contact.map((c) => <a key={c.href} href={c.href} className="rounded-sm text-ink-2 underline decoration-line-2 underline-offset-[3px] hover:text-ink">{c.label}</a>)}
              </span>
            </address>
          </div>

          <div className="relative">
            <div ref={map} className="relative overflow-hidden rounded-[28px] bg-[var(--land)] shadow-2 max-sm:rounded-[22px]">
              <svg viewBox="0 0 600 450" className="block h-auto w-full" role="img" aria-label={`Map: ${name}, ${w.minutes} minutes ${w.label.toLowerCase()} from ${w.from}`}>
                {/* Blocks, a park and the river. Few shapes, so the route and the door are the only things that speak. */}
                {[[30, 30, 170, 80], [230, 20, 150, 80], [410, 30, 170, 70], [30, 170, 120, 90], [330, 150, 70, 90], [440, 150, 140, 70], [200, 265, 120, 45], [460, 255, 120, 45]].map(([x, y, ww, hh], i) => (
                  <rect key={i} x={x} y={y} width={ww} height={hh} rx="10" fill="var(--block)" />
                ))}
                <rect x="180" y="140" width="125" height="100" rx="34" fill="var(--park)" />
                <path d="M0 345 C120 318 250 372 380 345 S540 318 600 332 V450 H0 Z" fill="var(--water)" />
                {/* The far water drifts very slowly, only while the map is on screen. */}
                <motion.path d="M-40 395 C100 372 220 412 360 392 S560 378 680 386 V450 H-40 Z" fill="var(--water-2)" opacity="0.7" animate={seen && !still ? { x: [0, -28, 0] } : undefined} transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }} />
                <g fill="none" stroke="var(--street)" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M0 130 L600 118" strokeWidth="16" />
                  <path d="M0 255 L600 240" strokeWidth="16" />
                  <path d="M210 0 L170 300" strokeWidth="12" />
                  <path d="M420 0 L410 320" strokeWidth="12" />
                  <path d="M0 320 C150 300 300 330 600 312" strokeWidth="10" />
                  <path d="M320 118 L320 250" strokeWidth="7" />
                  <path d="M520 118 L515 240" strokeWidth="7" />
                </g>

                {/* The route: drawn from where you start to the door, again each time you change how you’re coming. */}
                <motion.path
                  key={w.id}
                  d={w.path}
                  fill="none"
                  stroke="var(--route)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={still ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.1, ease }}
                />
                <motion.g key={`s-${w.id}`} initial={still ? false : { opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease }} style={{ transformOrigin: `${w.start[0]}px ${w.start[1]}px` }}>
                  <circle cx={w.start[0]} cy={w.start[1]} r="9" fill="var(--land)" stroke="var(--route)" strokeWidth="4" />
                </motion.g>

                <g>
                  {!still && <circle cx={door[0]} cy={door[1]} r="16" fill="var(--route)" opacity="0.18"><animate attributeName="r" values="12;26;12" dur="3s" repeatCount="indefinite" /><animate attributeName="opacity" values="0.25;0;0.25" dur="3s" repeatCount="indefinite" /></circle>}
                  <circle cx={door[0]} cy={door[1]} r="12" fill="var(--ink)" />
                  <circle cx={door[0]} cy={door[1]} r="4.5" fill="var(--land)" />
                </g>
              </svg>

              {/* Labels in HTML, so they stay crisp and readable at any size. Placed by percentage of the drawing, and the start label hangs inward so it never runs off the edge. */}
              <span className="pointer-events-none absolute -translate-x-[calc(100%+20px)] -translate-y-1/2 rounded-full bg-ink px-3 py-1 text-[13px] font-semibold whitespace-nowrap text-surface shadow-2 max-sm:text-[12px]" style={{ left: `${(door[0] / 600) * 100}%`, top: `${(door[1] / 450) * 100}%` }}>{name}</span>
              <motion.span
                key={`l-${w.id}`}
                className="pointer-events-none absolute translate-y-[18px] rounded-full bg-surface/90 px-2.5 py-1 text-[12.5px] whitespace-nowrap text-ink shadow-1 backdrop-blur-md nums max-sm:hidden"
                style={w.start[0] < 300 ? { left: `max(12px, calc(${(w.start[0] / 600) * 100}% - 18px))`, top: `${(w.start[1] / 450) * 100}%` } : { right: `max(12px, calc(${100 - (w.start[0] / 600) * 100}% - 18px))`, top: `${(w.start[1] / 450) * 100}%` }}
                initial={still ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3, delay: still ? 0 : 0.15 }}
              >
                {w.from} · <span className="font-semibold">{w.minutes} min</span>
              </motion.span>

              <div role="tablist" aria-label="How are you coming?" className="absolute top-4 left-4 flex rounded-full bg-surface/85 p-1 shadow-2 backdrop-blur-md max-sm:top-3 max-sm:left-3">
                {ways.map((v, i) => (
                  <button
                    key={v.id}
                    ref={(el) => { tabs.current[i] = el }}
                    type="button"
                    role="tab"
                    aria-selected={i === way}
                    tabIndex={i === way ? 0 : -1}
                    onClick={() => pick(i)}
                    onKeyDown={(e) => keys(e, i)}
                    className={cn('press relative h-8 rounded-full px-3.5 text-[13.5px] font-medium transition-colors max-sm:h-7 max-sm:px-3 max-sm:text-[12.5px]', i === way ? 'text-surface' : 'text-ink-2 hover:text-ink')}
                  >
                    {i === way && <motion.span layoutId={`${id}-way`} className="absolute inset-0 rounded-full bg-ink" transition={still ? { duration: 0 } : { type: 'spring', visualDuration: 0.25, bounce: 0 }} />}
                    <span className="relative">{v.label}</span>
                  </button>
                ))}
              </div>

              <a href={directions} className="press group absolute right-4 bottom-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-ink pr-3.5 pl-4 text-[14px] font-semibold text-surface shadow-2 hover:bg-ink/88 max-sm:right-3 max-sm:bottom-3 max-sm:h-9 max-sm:text-[13px]">
                Directions
                <ArrowUpRight aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-px group-hover:-translate-y-px" />
              </a>
            </div>
            {/* On a phone the map is too small for a second label, so the route is said under it instead. */}
            <p aria-hidden className="mt-3 px-1 text-[13.5px] text-ink-2 nums sm:hidden">{w.from} · <span className="font-semibold text-ink">{w.minutes} min</span></p>
          </div>
        </div>
        {region}
      </section>
    </Kit>
  )
}

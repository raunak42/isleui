'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowRight, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { ease, fold } from './lib/motion'
import { useStill } from './lib/still'

type Props = {
  /** Change it for a new announcement. Someone who hid the last one will see this one. */
  id: string
  message: string
  href: string
  /** When it happens, as an ISO time. Shown in the visitor’s own time zone, and the bar leaves by itself once it’s over. */
  starts: string
  ends: string
  /** Offers a calendar file for the event. */
  calendar?: { title: string; details?: string }
  /** Your header. Put `dock` in it where the bar should tuck itself away to. */
  children: (dock: ReactNode) => ReactNode
}
type Spot = { x: number; y: number; w: number }

const MIN = 60_000
const key = (id: string) => `isle-announce:${id}`
const read = (id: string) => { try { return localStorage.getItem(key(id)) === 'hidden' } catch { return false } }
const write = (id: string, hidden: boolean) => { try { if (hidden) localStorage.setItem(key(id), 'hidden'); else localStorage.removeItem(key(id)) } catch { /* private mode */ } }

/** When it is, in words that fit a pill: “In 20 min”, “Today 8:30 PM”, “Thu 8:30 PM”. */
function when(starts: number, ends: number, now: number) {
  if (now >= starts && now < ends) return 'Live now'
  const mins = Math.round((starts - now) / MIN)
  if (mins <= 59) return `In ${Math.max(1, mins)} min`
  const d = new Date(starts), t = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((day(d) - day(new Date(now))) / 86_400_000)
  if (days === 0) return `Today ${t}`
  if (days === 1) return `Tomorrow ${t}`
  if (days < 7) return `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${t}`
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${t}`
}
const ics = (title: string, details: string, href: string, a: number, b: number) => {
  const z = (n: number) => new Date(n).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const esc = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Isle//Announcement//EN', 'BEGIN:VEVENT', `UID:${a}-${title.length}@isle`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(a)}`, `DTEND:${z(b)}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(details)}`, `URL:${href}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(body)}`
}

/**
 * An announcement bar that behaves. It says when things happen in your own time zone, counts down when it’s close,
 * and leaves by itself once the event is over. Hide it and it doesn’t vanish: the little time pill hops up into the
 * header and waits there, so it’s one tap to bring back. It remembers you hid it, until there’s something new.
 */
export function EdgeAnnounce({ id, message, href, starts, ends, calendar, children }: Props) {
  const uid = useId()
  const root = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const dock = useRef<HTMLButtonElement>(null)
  const link = useRef<HTMLAnchorElement>(null)
  const still = useStill()
  const [say, region] = useAnnouncer()
  const [hidden, setHidden] = useState(() => typeof window !== 'undefined' && read(id))
  const [now, setNow] = useState(() => Date.now())
  const [flight, setFlight] = useState<{ from: Spot; to: Spot; up: boolean }>()
  const pending = useRef<{ from: Spot; drop: number; up: boolean } | null>(null)
  /* Only move focus when someone pressed something, never on load. */
  const pressed = useRef(false)
  const a = Date.parse(starts), b = Date.parse(ends)
  const over = now >= b
  const live = now >= a && !over
  const label = when(a, b, now)
  const full = new Date(a).toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })

  useEffect(() => setHidden(read(id)), [id])
  /* Keeps the countdown honest, and lets the bar go when the event ends. Faster in the last hour. */
  useEffect(() => {
    if (over) return
    const t = setInterval(() => setNow(Date.now()), a - now < 60 * MIN ? 15_000 : MIN)
    return () => clearInterval(t)
  }, [a, now, over])

  const spot = (el: Element | null): Spot => {
    const r = el!.getBoundingClientRect(), o = root.current!.getBoundingClientRect()
    return { x: r.left - o.left, y: r.top - o.top, w: r.width }
  }
  const hide = () => {
    if (!still && pill.current && bar.current) {
      pending.current = { from: spot(pill.current), drop: bar.current.offsetHeight, up: true }
      /* The bar keeps its last look while it folds away, so take the pill out of it now: it’s the one in the air. */
      pill.current.style.opacity = '0'
    }
    pressed.current = true
    write(id, true)
    setHidden(true)
    say('Announcement hidden. It’s in the header if you want it back')
  }
  const show = () => {
    if (!still && dock.current) pending.current = { from: spot(dock.current), drop: 0, up: false }
    pressed.current = true
    write(id, false)
    setHidden(false)
  }
  /* Where it lands. Going up, the header is about to rise by the bar’s height, so aim for where it will be. */
  useLayoutEffect(() => {
    const p = pending.current, byHand = pressed.current
    pending.current = null
    pressed.current = false
    if (hidden && dock.current) {
      if (p) { const d = spot(dock.current); setFlight({ from: p.from, to: { ...d, y: d.y - p.drop }, up: true }) }
      if (byHand) dock.current.focus({ preventScroll: true })
    }
    if (!hidden && pill.current) {
      if (p) setFlight({ from: p.from, to: spot(pill.current), up: false })
      if (byHand) link.current?.focus({ preventScroll: true })
    }
  }, [hidden])

  const flying = !!flight
  const dot = (
    <span aria-hidden className="relative grid size-2 shrink-0 place-items-center">
      {live && !still && <span className="absolute inset-0 animate-ping rounded-full bg-ok opacity-60 [animation-duration:1.8s]" />}
      <span className={cn('size-2 rounded-full', live ? 'bg-ok' : 'bg-[var(--sea)]')} />
    </span>
  )
  const face = <>{dot}<span className="nums whitespace-nowrap">{label}</span></>
  const pillLook = 'flex h-7 items-center gap-2 rounded-full bg-surface px-2.5 text-[13px] font-semibold text-ink shadow-[0_0_0_1px_oklch(0.45_0.06_200/0.1),0_1px_2px_oklch(0.3_0.05_200/0.12),0_4px_10px_-4px_oklch(0.3_0.05_200/0.18)] dark:bg-[oklch(0.36_0.04_200)] dark:shadow-[0_0_0_1px_oklch(1_0_0/0.09),0_2px_6px_oklch(0_0_0/0.3)]'

  const dockEl = hidden && !over ? (
    <motion.button
      ref={dock}
      type="button"
      onClick={show}
      aria-label={`Show announcement: ${message}, ${full}`}
      title={full}
      className={cn('press hit', pillLook, 'transition-[box-shadow,background-color] duration-150 hover:bg-[color-mix(in_oklab,var(--surface),var(--sea)_8%)] dark:hover:bg-[oklch(0.4_0.045_200)]')}
      initial={false}
      style={{ opacity: flying ? 0 : 1 }}
    >
      {face}
    </motion.button>
  ) : null

  return (
    <Kit>
      <div ref={root} className="relative [--sea:oklch(0.62_0.1_200)] dark:[--sea:oklch(0.78_0.1_195)]">
        <AnimatePresence initial={false}>
          {!hidden && !over && (
            <motion.div
              key="bar"
              initial={still ? { opacity: 0 } : { height: 0 }}
              animate={still ? { opacity: 1 } : { height: 'auto' }}
              exit={still ? { opacity: 0 } : { height: 0 }}
              transition={{ ...fold, duration: 0.34 }}
              className="overflow-hidden"
            >
              <aside ref={bar} aria-labelledby={`${uid}-m`} className="relative bg-[oklch(0.955_0.03_200)] text-ink dark:bg-[oklch(0.29_0.04_205)]">
                {/* A little light on the water. */}
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(40%_140%_at_30%_0%,oklch(1_0_0/0.65),transparent_70%),radial-gradient(30%_120%_at_85%_100%,oklch(0.9_0.05_180/0.6),transparent_70%)] dark:bg-[radial-gradient(40%_140%_at_30%_0%,oklch(1_0_0/0.06),transparent_70%),radial-gradient(30%_120%_at_85%_100%,oklch(0.45_0.06_180/0.35),transparent_70%)]" />
                <div className="relative mx-auto flex min-h-11 max-w-[1200px] items-center justify-center gap-3.5 py-2 pr-12 pl-4 max-sm:justify-start max-sm:gap-2.5 max-sm:pl-3">
                  <span ref={pill} title={full} className={cn(pillLook, 'shrink-0', flying && 'opacity-0')}>{face}</span>
                  <a
                    ref={link}
                    id={`${uid}-m`}
                    href={href}
                    className="group flex min-w-0 items-center gap-1.5 rounded-md text-[14px] leading-5 font-medium text-ink"
                  >
                    <span className="min-w-0 decoration-[color-mix(in_oklab,var(--ink),transparent_70%)] underline-offset-[3px] group-hover:underline max-sm:line-clamp-2">{message}</span>
                    <ArrowRight aria-hidden className="size-3.5 shrink-0 text-ink-2 transition-transform duration-200 group-hover:translate-x-0.5 max-sm:hidden" />
                  </a>
                  {calendar && (
                    <>
                      <a
                        href={ics(calendar.title, calendar.details ?? message, href, a, b)}
                        download={`${calendar.title.replace(/[^\w]+/g, '-').toLowerCase()}.ics`}
                        className="shrink-0 rounded-md text-[14px] text-ink-2 underline decoration-[color-mix(in_oklab,var(--ink),transparent_78%)] underline-offset-[3px] transition-colors duration-150 hover:text-ink max-md:hidden"
                      >
                        Add to calendar
                      </a>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={hide}
                    aria-label="Hide announcement"
                    className="press absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-ink-2 transition-colors duration-150 hover:bg-[oklch(0.3_0.05_200/0.08)] hover:text-ink dark:hover:bg-[oklch(1_0_0/0.08)]"
                  >
                    <X className="size-4" strokeWidth={2} />
                  </button>
                </div>
              </aside>
            </motion.div>
          )}
        </AnimatePresence>

        {children(dockEl)}

        {/* The pill itself, on its way between the bar and the header. A small hop, so it reads as one thing moving. */}
        {flight && (
          <motion.span
            aria-hidden
            className={cn(pillLook, 'pointer-events-none absolute top-0 left-0 z-50 justify-center')}
            initial={{ x: flight.from.x, y: flight.from.y, width: flight.from.w, scale: 1 }}
            animate={{
              x: flight.to.x,
              y: [flight.from.y, Math.max(3, Math.min(flight.from.y, flight.to.y) - 10), flight.to.y],
              width: flight.to.w,
              scale: [1, 1.08, 1],
            }}
            transition={{ duration: 0.56, ease: [0.45, 0, 0.2, 1], y: { duration: 0.56, ease: ['easeOut', 'easeInOut'], times: [0, 0.42, 1] }, scale: { duration: 0.56, times: [0, 0.4, 1], ease } }}
            onAnimationComplete={() => setFlight(undefined)}
          >
            {face}
          </motion.span>
        )}
        {region}
      </div>
    </Kit>
  )
}

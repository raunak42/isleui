'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { clamp, money } from './lib/format'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

export type Day = { label: string; /** Short form for the axis, such as “Dec 1”. */ short: string; cents: number }
type Props = {
  title: string
  /** What it says over the empty chart. */
  empty: { title: string; body: string; action: string; other?: string }
  /** A believable month, drawn faintly until the real one arrives. Same length as what `connect` returns. */
  sample: number[]
  /** Fetches the real days, or says why it couldn’t. */
  connect: () => Promise<Day[] | string>
  onOther?: () => void
}

const H = 196
const TOP = 18

/** A smooth line through the points that never overshoots between two of them, so a quiet day never dips below zero. */
function curve(pts: [number, number][]) {
  if (pts.length < 2) return ''
  const n = pts.length, d: number[] = [], m: number[] = []
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]))
  m.push(d[0])
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2)
  m.push(d[n - 2])
  let s = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = (x1 - x0) / 3
    s += ` C${x0 + h},${y0 + m[i] * h} ${x1 - h},${y1 - m[i + 1] * h} ${x1},${y1}`
  }
  return s
}

/**
 * An empty chart that isn’t blank: a faint sample month shows what will be here, with the way to fill it right on top.
 * Connect, and your real days pour in from the left, washing the sample away as they go while the total counts up
 * beside them.
 */
export function StartEmptyChart({ title, empty, sample, connect, onOther }: Props) {
  const still = useStill()
  const uid = useId().replace(/:/g, '')
  const [say, region] = useAnnouncer()
  const wrap = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(600)
  const [days, setDays] = useState<Day[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [why, setWhy] = useState('')
  const [done, setDone] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const p = useMotionValue(0)
  const [prog, setProg] = useState(0)
  useMotionValueEvent(p, 'change', setProg)

  useLayoutEffect(() => {
    const el = wrap.current!
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el); setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  const values = days?.map((d) => d.cents) ?? sample
  const top = Math.max(...values, ...sample) * 1.12
  const x = (i: number) => (i / (values.length - 1)) * w
  const y = (v: number) => TOP + (1 - v / top) * (H - TOP)
  const ghost: [number, number][] = sample.map((v, i) => [x(i), y(v)])
  const real: [number, number][] = days ? days.map((d, i) => [x(i), y(d.cents)]) : []
  const head = prog * w
  /* Where the line is at the moment, for the bright drop at its tip. */
  const at = prog * (values.length - 1), i0 = Math.floor(at), f = at - i0
  const headY = real.length ? real[Math.min(i0, real.length - 1)][1] * (1 - f) + (real[Math.min(i0 + 1, real.length - 1)]?.[1] ?? 0) * f : 0
  const upto = days ? days.reduce((n, d, i) => n + (i <= at ? d.cents : i - 1 < at ? d.cents * (at - (i - 1)) : 0), 0) : 0
  const total = days?.reduce((n, d) => n + d.cents, 0) ?? 0
  const best = days ? days.reduce((b, d, i) => (d.cents > days[b].cents ? i : b), 0) : 0

  const go = async () => {
    if (busy) return
    setBusy(true); setWhy('')
    const got = await connect().catch(() => 'That didn’t work. Try again')
    setBusy(false)
    if (typeof got === 'string') { setWhy(got); say(got); return }
    setDays(got)
    say(`Connected. ${got.length} days in, ${money(got.reduce((n, d) => n + d.cents, 0), { cents: false })} in total.`)
    if (still) { p.jump(1); setDone(true); return }
    p.jump(0)
    animate(p, 1, { duration: 2.4, delay: 0.35, ease: [0.4, 0, 0.25, 1], onComplete: () => setDone(true) })
  }
  useEffect(() => () => p.stop(), [p])

  const pick = (clientX: number) => {
    const r = wrap.current!.getBoundingClientRect()
    setHover(clamp(Math.round(((clientX - r.left) / r.width) * (values.length - 1)), 0, values.length - 1))
  }
  const shown = hover !== null && done && days ? days[hover] : null

  return (
    <Kit>
      <section
        aria-label={title}
        className={cn(
          'w-full max-w-[640px] rounded-2xl bg-surface shadow-2',
          '[--sea:oklch(0.66_0.1_200)] [--sea-soft:oklch(0.86_0.07_195/0.55)] [--sea-0:oklch(0.86_0.07_195/0)] [--mist:oklch(0.72_0.06_205/0.12)] [--mist-line:oklch(0.6_0.06_205/0.28)]',
          'dark:[--sea:oklch(0.8_0.1_195)] dark:[--sea-soft:oklch(0.55_0.09_200/0.45)] dark:[--sea-0:oklch(0.55_0.09_200/0)] dark:[--mist:oklch(0.7_0.06_200/0.1)] dark:[--mist-line:oklch(0.75_0.06_200/0.25)]',
        )}
      >
        <header className="flex items-start justify-between gap-4 px-6 pt-5 max-sm:px-5">
          <div className="min-w-0">
            <h3 className="text-[13px] text-ink-2">{title}</h3>
            <p className="nums mt-1 text-[34px] leading-[40px] font-semibold tracking-[-0.03em] max-sm:text-[30px]">
              {days ? <span aria-hidden>{money(Math.round(upto), { cents: false })}</span> : <span className="text-ink-3">$0</span>}
              {days && <span className="sr-only">{money(total, { cents: false })}</span>}
            </p>
          </div>
          <p className="mt-1 shrink-0 text-right text-[13px] text-ink-3">
            <Swap id={done ? 'done' : days ? 'in' : 'none'} align="end">
              {done && days ? <span><span className="text-ink-2">Best day</span> {days[best].label}</span> : days ? 'Bringing in your days' : 'Last 30 days'}
            </Swap>
          </p>
        </header>

        <div className="relative mt-3 px-6 pb-5 max-sm:px-5">
          <div
            ref={wrap}
            className={cn('relative rounded-[10px] focus-visible:outline-offset-[6px]', done && 'cursor-crosshair')}
            style={{ height: H + 22 }}
            onPointerMove={(e) => done && pick(e.clientX)}
            onPointerLeave={() => setHover(null)}
            role={done ? 'slider' : undefined}
            tabIndex={done ? 0 : -1}
            aria-label={done ? 'Day' : undefined}
            aria-valuemin={done ? 0 : undefined}
            aria-valuemax={done ? values.length - 1 : undefined}
            aria-valuenow={done ? hover ?? best : undefined}
            aria-valuetext={done && days ? `${days[hover ?? best].label}, ${money(days[hover ?? best].cents, { cents: false })}` : undefined}
            onFocus={() => done && setHover((h) => h ?? best)}
            onBlur={() => setHover(null)}
            onKeyDown={(e) => {
              if (!done) return
              const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'Home' ? -999 : e.key === 'End' ? 999 : 0
              if (!step) return
              e.preventDefault()
              setHover((h) => clamp((h ?? best) + step, 0, values.length - 1))
            }}
          >
            <svg width={w} height={H} className="block overflow-visible" aria-hidden>
              <defs>
                <linearGradient id={`${uid}-sea`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" style={{ stopColor: 'var(--sea-soft)' }} />
                  <stop offset="1" style={{ stopColor: 'var(--sea-0)' }} />
                </linearGradient>
                <clipPath id={`${uid}-done`}><rect x={-4} y={-20} width={Math.max(0, head + 4)} height={H + 40} /></clipPath>
                {/* The sample fades out just ahead of the real line, so it’s washed away rather than cut. */}
                <linearGradient id={`${uid}-fadeg`} x1="0" y1="0" x2={w} y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset={clamp((head - 6) / w, 0, 1)} stopColor="black" />
                  <stop offset={clamp((head + 70) / w, 0, 1)} stopColor="white" />
                </linearGradient>
                <mask id={`${uid}-left`}><rect x={-10} y={-20} width={w + 20} height={H + 40} fill={days ? `url(#${uid}-fadeg)` : 'white'} /></mask>
              </defs>
              {/* Faint rules, so the chart has a floor and some height even empty. */}
              {[0.25, 0.5, 0.75].map((k) => <rect key={k} x={0} y={TOP + (1 - k) * (H - TOP) - 0.5} width={w} height={1} className="fill-line" />)}
              {!done && <g mask={`url(#${uid}-left)`}>
                <path d={`${curve(ghost)} L${w},${H} L0,${H} Z`} style={{ fill: 'var(--mist)' }} />
                <path d={curve(ghost)} fill="none" style={{ stroke: 'var(--mist-line)' }} strokeWidth={2} strokeLinecap="round" />
              </g>}
              {days && (
                <g clipPath={`url(#${uid}-done)`}>
                  <path d={`${curve(real)} L${w},${H} L0,${H} Z`} fill={`url(#${uid}-sea)`} />
                  <path d={curve(real)} fill="none" style={{ stroke: 'var(--sea)' }} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" />
                </g>
              )}
              {days && !done && prog > 0 && (
                <g>
                  <circle cx={head} cy={headY} r={10} style={{ fill: 'var(--sea-soft)' }} />
                  <circle cx={head} cy={headY} r={4} style={{ fill: 'var(--sea)' }} />
                </g>
              )}
              {done && days && (
                <motion.g initial={still ? false : { opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', visualDuration: 0.35, bounce: 0.3 }} style={{ originX: `${real[best][0]}px`, originY: `${real[best][1]}px` }}>
                  <circle cx={real[best][0]} cy={real[best][1]} r={5} className="fill-surface" style={{ stroke: 'var(--sea)' }} strokeWidth={2.25} />
                </motion.g>
              )}
              {shown && hover !== null && (
                <g>
                  <rect x={real[hover][0] - 0.75} y={TOP - 6} width={1.5} height={H - TOP + 6} className="fill-line-2" />
                  <circle cx={real[hover][0]} cy={real[hover][1]} r={4.5} style={{ fill: 'var(--sea)' }} className="stroke-surface" strokeWidth={2} />
                </g>
              )}
            </svg>
            {/* The axis: first, middle and last day. */}
            <div className="nums mt-1.5 flex justify-between text-[12px] text-ink-3" aria-hidden>
              {(days ? [days[0].short, days[Math.floor(days.length / 2)].short, days.at(-1)!.short] : ['30 days ago', '', 'Today']).map((t, i) => <span key={i}>{t}</span>)}
            </div>
            {!days && <span className="absolute top-1 left-0 rounded-full bg-sunken px-2 py-0.5 text-[11.5px] font-medium text-ink-3 shadow-[inset_0_0_0_1px_var(--line)]">Sample</span>}
            {shown && hover !== null && (
              <div className="pointer-events-none absolute z-10 rounded-lg bg-raised px-2.5 py-1.5 text-[12.5px] whitespace-nowrap shadow-2" style={{ left: clamp(real[hover][0] + (real[hover][0] > w - 140 ? -132 : 12), 0, w - 120), top: real[hover][1] < 90 ? real[hover][1] + 14 : real[hover][1] - 66, width: 120 }}>
                <p className="text-ink-3">{shown.label}</p>
                <p className="nums font-semibold">{money(shown.cents, { cents: false })}</p>
              </div>
            )}

            <AnimatePresence>
              {!days && (
                <motion.div
                  key="empty"
                  className="absolute inset-x-0 top-[34px] mx-auto w-[min(340px,100%)] rounded-2xl bg-raised/90 p-5 text-center shadow-3 backdrop-blur-md max-sm:p-4"
                  initial={false}
                  exit={{ opacity: 0, y: -6, scale: 0.98, filter: 'blur(4px)', transition: { duration: 0.28, ease } }}
                >
                  <p className="text-[15px] font-semibold tracking-[-0.01em]">{empty.title}</p>
                  <p className="mx-auto mt-1 max-w-[290px] text-[13.5px] text-balance text-ink-2">{empty.body}</p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <Button variant="solid" aria-disabled={busy || undefined} onClick={() => void go()} className="h-9 rounded-[10px] px-3.5">
                      <Swap id={busy ? 'busy' : 'go'} align="center">{busy ? 'Connecting' : empty.action}</Swap>
                    </Button>
                    {empty.other && <Button variant="ghost" onClick={onOther} className="h-9 rounded-[10px]">{empty.other}</Button>}
                  </div>
                  <AnimatePresence initial={false}>
                    {why && <motion.p key={why} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-3 text-[13px] text-bad">{why}</motion.p>}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        {region}
      </section>
    </Kit>
  )
}

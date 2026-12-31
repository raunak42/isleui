'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowDown, ArrowUp } from 'lucide-react'
import { animate, AnimatePresence, motion } from 'motion/react'
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { clamp } from './lib/format'
import { ease, fold } from './lib/motion'
import { axis, change, smooth, sum } from './lib/series'
import { useStill } from './lib/still'

export type KpiPart = { label: string; now: number[]; was: number[] }
export type Kpi = {
  id: string
  label: string
  /** Add the days up (money, signups) or take the latest (accounts open today). */
  kind: 'sum' | 'last'
  /** Whether more is good news. Tickets going up is not. */
  up: 'good' | 'bad'
  format: (v: number) => string
  short: (v: number) => string
  now: number[]
  was: number[]
  /** Up to three pieces that add up to the whole, so the change can be traced to one of them. */
  parts: KpiPart[]
  /** What the parts are split by, e.g. "plan". */
  by: string
}

type Props = {
  title: string
  sub: string
  /** One label per day, e.g. "Nov 12". */
  days: string[]
  /** The same days last period, e.g. "Oct 12". */
  daysBefore: string[]
  before: string
  kpis: Kpi[]
  open?: string
}

const H = 200
const PAD = { top: 12, bottom: 24, left: 48, right: 8 }
const SPARK = 30
/* Three slots checked for color blindness in both modes, all pairs. */
const SLOTS = ['var(--k-1)', 'var(--k-2)', 'var(--k-3)']

const total = (k: Pick<Kpi, 'kind'>, v: number[]) => (k.kind === 'sum' ? sum(v) : v[v.length - 1])
const running = (v: number[]) => { let t = 0; return v.map((d) => (t += d)) }

/**
 * How far ahead of last period each part has got, day by day. Gains stack up from
 * zero, losses hang below it, and the net is the line on top: the lead and where it
 * came from, in one picture.
 */
function lead(k: Kpi) {
  const gap = (p: KpiPart) => (k.kind === 'sum' ? running(p.now).map((v, i) => v - running(p.was)[i]) : p.now.map((v, i) => v - p.was[i]))
  const parts = k.parts.map(gap)
  const n = k.now.length
  const net = Array.from({ length: n }, (_, i) => sum(parts.map((p) => p[i])))
  const bands = parts.map(() => [] as [number, number][])
  for (let i = 0; i < n; i++) {
    let up = 0, down = 0
    parts.forEach((p, j) => {
      const v = p[i]
      if (v >= 0) { bands[j].push([up, up + v]); up += v } else { bands[j].push([down + v, down]); down += v }
    })
  }
  const hi = Math.max(0, ...bands.flat().map((b) => b[1]), ...net)
  const lo = Math.min(0, ...bands.flat().map((b) => b[0]), ...net)
  const step = axis(Math.max(hi - lo, 1), 4)[1]
  const top = Math.max(step, Math.ceil(hi / step) * step)
  const bottom = lo < 0 ? Math.floor(lo / step) * step : 0
  const ticks: number[] = []
  for (let t = bottom; t <= top + step / 2; t += step) ticks.push(t)
  return { parts, net, bands, top, bottom, ticks }
}

/**
 * Headline numbers that explain themselves. Opening one sends its sparkline out of
 * the tile to become the chart of how far ahead of last month it is, and the part
 * that put it there fills in underneath. That's the question everyone asks next,
 * and the usual KPI row leaves it to someone else's spreadsheet.
 */
export function DataKpi({ title, sub, days, daysBefore, before, kpis, open: first }: Props) {
  const [open, setOpen] = useState<string | null>(first ?? null)
  const [width, setWidth] = useState(0)
  const [leaping, setLeaping] = useState(false)
  const card = useRef<HTMLElement>(null)
  const plot = useRef<HTMLDivElement>(null)
  const sparks = useRef<Record<string, SVGSVGElement | null>>({})
  const flier = useRef<SVGPathElement>(null)
  const still = useStill()
  const [say, region] = useAnnouncer()
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const kpi = kpis.find((k) => k.id === open) ?? null
  const n = days.length

  useLayoutEffect(() => {
    const el = plot.current
    if (!el) return
    setWidth(el.clientWidth)
    const seen = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    seen.observe(el)
    return () => seen.disconnect()
  }, [open])

  const shape = useMemo(() => (kpi ? lead(kpi) : null), [kpi])
  const scaleY = (v: number, s = shape) => (s ? PAD.top + ((s.top - v) / (s.top - s.bottom)) * (H - PAD.top - PAD.bottom) : 0)

  /* The leap: the tile's own sparkline travels to the chart point by point and lands on the net line. */
  const pending = useRef<string | null>(null)
  useLayoutEffect(() => {
    const id = pending.current
    pending.current = null
    if (!id || !kpi || !shape || still || !card.current || !plot.current || !sparks.current[id] || !flier.current) { setLeaping(false); return }
    const base = card.current.getBoundingClientRect()
    const s = sparks.current[id]!.getBoundingClientRect()
    const p = plot.current.getBoundingClientRect()
    const lo = Math.min(...kpi.now), hi = Math.max(...kpi.now)
    const w = p.width - PAD.left - PAD.right
    const from = kpi.now.map((v, i) => [s.left - base.left + (i / (n - 1)) * s.width, s.top - base.top + 2 + (1 - (v - lo) / (hi - lo || 1)) * (s.height - 4)])
    const to = shape.net.map((v, i) => [p.left - base.left + PAD.left + (i / (n - 1)) * w, p.top - base.top + scaleY(v)])
    const path = flier.current
    const run = animate(0, 1, {
      duration: 0.75,
      ease,
      onUpdate: (t) => {
        /* Points set off one after another, left to right, so the line pours out of the tile rather than scaling. */
        const pts = from.map(([fx, fy], i) => {
          const k = clamp((t - (i / n) * 0.3) / 0.7, 0, 1)
          const e = 1 - (1 - k) ** 3
          return [fx + (to[i][0] - fx) * e, fy + (to[i][1] - fy) * e] as [number, number]
        })
        path.setAttribute('d', smooth(pts))
        path.setAttribute('stroke-width', String(1.5 + t * 0.5))
      },
      onComplete: () => setLeaping(false),
    })
    return () => run.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const choose = (id: string) => {
    if (open === id) { setOpen(null); say('Closed'); return }
    pending.current = id
    if (!still) setLeaping(true)
    setOpen(id)
    const k = kpis.find((m) => m.id === id)!
    say(`${k.label}, ${k.format(total(k, k.now))}`)
  }

  return (
    <Kit>
      <section
        ref={card}
        aria-label={title}
        className={cn(
          '@container relative w-full max-w-[880px] rounded-2xl bg-surface p-5 shadow-1 sm:p-6',
          '[--k-1:oklch(0.5_0.105_228)] [--k-2:oklch(0.74_0.13_170)] [--k-3:oklch(0.62_0.12_295)] [--k-net:var(--ink)]',
          'dark:[--k-1:oklch(0.54_0.11_232)] dark:[--k-2:oklch(0.7_0.13_165)] dark:[--k-3:oklch(0.68_0.12_300)]',
        )}
      >
        <div>
          <h3 className="text-[15px] font-semibold">{title}</h3>
          <p className="mt-0.5 text-[13px] text-pretty text-ink-2">{sub}</p>
        </div>

        <div className="mt-5 grid grid-cols-4 gap-2.5 @max-[640px]:grid-cols-2">
          {kpis.map((k) => {
            const v = total(k, k.now)
            const d = change(v, total(k, k.was))
            const good = d === null || d === 0 ? null : (d > 0) === (k.up === 'good')
            const on = open === k.id
            const lo = Math.min(...k.now), hi = Math.max(...k.now)
            return (
              <button
                key={k.id}
                type="button"
                aria-expanded={on}
                aria-controls={`${uid}panel`}
                onClick={() => choose(k.id)}
                className={cn(
                  'press group relative flex min-w-0 flex-col items-start rounded-xl p-3.5 text-left [--press-to:0.985]',
                  on ? 'bg-raised shadow-2' : 'bg-sunken shadow-[inset_0_0_0_1px_var(--line)] hover:bg-[color-mix(in_oklab,var(--sunken),var(--ink)_3%)]',
                )}
              >
                <span className="text-[13px] text-ink-2">{k.label}</span>
                <span className="mt-1 text-[24px] leading-8 font-semibold tracking-[-0.02em] @max-[400px]:text-[20px]">{k.format(v)}</span>
                {d !== null && (
                  <span className={cn('nums mt-0.5 inline-flex items-center gap-0.5 text-[12.5px] font-medium', good === null ? 'text-ink-2' : good ? 'text-ok' : 'text-bad')}>
                    {d > 0 ? <ArrowUp aria-label="Up" className="size-3.5" /> : d < 0 ? <ArrowDown aria-label="Down" className="size-3.5" /> : null}
                    {Math.abs(d)}%<span className="ml-1 font-normal text-ink-3 @max-[400px]:hidden">vs {before}</span>
                  </span>
                )}
                <svg ref={(el) => { sparks.current[k.id] = el }} aria-hidden viewBox={`0 0 100 ${SPARK}`} preserveAspectRatio="none" className="mt-3 h-[30px] w-full overflow-visible">
                  <path
                    d={smooth(k.now.map((p, i) => [(i / (n - 1)) * 100, 2 + (1 - (p - lo) / (hi - lo || 1)) * (SPARK - 4)]))}
                    fill="none"
                    stroke={on ? 'var(--ink)' : 'var(--ink-3)'}
                    strokeOpacity={on ? 1 : 0.8}
                    strokeWidth="1.5"
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={cn('transition-[stroke,opacity] duration-300', on && leaping && 'opacity-25')}
                  />
                </svg>
              </button>
            )
          })}
        </div>

        <AnimatePresence initial={false}>
          {kpi && shape && (
            <motion.div
              key="panel"
              id={`${uid}panel`}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1, transition: { height: fold, opacity: { duration: 0.2 } } }}
              exit={{ height: 0, opacity: 0, transition: { height: fold, opacity: { duration: 0.12 } } }}
              className="overflow-hidden"
            >
              <Detail key={kpi.id} kpi={kpi} shape={shape} days={days} daysBefore={daysBefore} before={before} plot={plot} width={width} y={scaleY} leaping={leaping} say={say} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* The traveling line, drawn over everything while it flies. */}
        <svg aria-hidden className={cn('pointer-events-none absolute inset-0 size-full overflow-visible', !leaping && 'invisible')}>
          <path ref={flier} fill="none" stroke="var(--k-net)" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {region}
      </section>
    </Kit>
  )
}

type DetailProps = {
  kpi: Kpi
  shape: ReturnType<typeof lead>
  days: string[]
  daysBefore: string[]
  before: string
  plot: React.RefObject<HTMLDivElement | null>
  width: number
  y: (v: number) => number
  leaping: boolean
  say: (s: string) => void
}

function Detail({ kpi, shape, days, daysBefore, before, plot, width, y, leaping, say }: DetailProps) {
  const [part, setPart] = useState<number | null>(null)
  const [at, setAt] = useState<number | null>(null)
  const n = days.length
  const inner = Math.max(0, width - PAD.left - PAD.right)
  const x = (i: number) => PAD.left + (i / (n - 1)) * inner
  const pts = (v: number[]) => v.map((p, i) => [x(i), y(p)] as [number, number])
  const band = (b: [number, number][]) => {
    const upper = smooth(pts(b.map((d) => d[1])))
    const lower = smooth(pts(b.map((d) => d[0])).reverse())
    return `${upper}L${lower.slice(1)}Z`
  }

  const end = shape.parts.map((p) => p[n - 1])
  const net = shape.net[n - 1]
  const top = end.reduce((m, d, i) => (Math.abs(d) > Math.abs(end[m]) ? i : m), 0)
  const signed = (d: number) => `${Math.round(d) > 0 ? '+' : Math.round(d) < 0 ? '−' : ''}${kpi.format(Math.abs(d))}`
  const good = (d: number) => (d > 0) === (kpi.up === 'good')
  const zero = y(0)
  const tipLeft = at !== null ? x(at) : 0
  const flip = at !== null && tipLeft > width - 180
  const gap = Math.max(1, Math.ceil((n - 1) / (width < 420 ? 2 : 4)))
  const marks = Array.from({ length: Math.floor((n - 1) / gap) + 1 }, (_, k) => k * gap)
  const word = net >= 0 ? 'Up' : 'Down'
  const share = (i: number) => (net ? Math.round((end[i] / net) * 100) : 0)

  return (
    <div className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-x-8 gap-y-4 pt-6 @max-[640px]:grid-cols-1">
      <div className="col-span-full">
        <p className="text-[20px] leading-7 font-semibold tracking-[-0.015em]">{word} {kpi.format(Math.abs(net))} on {before}</p>
        <p className="mt-0.5 text-[13px] text-pretty text-ink-2">
          {kpi.parts[top].label} did most of it, {signed(end[top])}{Math.abs(share(top)) > 100 ? `, more than the whole change` : ''}.
        </p>
      </div>
      <div className="min-w-0">
        <div
          ref={plot}
          role="slider"
          tabIndex={0}
          aria-label={`How far ${kpi.label.toLowerCase()} is from ${before}, day by day. Arrow keys read each day`}
          aria-valuemin={0}
          aria-valuemax={n - 1}
          aria-valuenow={at ?? n - 1}
          aria-valuetext={at !== null ? `${days[at]}: ${signed(shape.net[at])} on ${daysBefore[at]}. ${kpi.parts.map((p, j) => `${p.label} ${signed(shape.parts[j][at])}`).join(', ')}` : `${signed(net)} on ${before}`}
          className="relative cursor-crosshair touch-pan-y rounded-lg outline-offset-4 select-none"
          style={{ height: H }}
          onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAt(clamp(Math.round(((e.clientX - r.left - PAD.left) / inner) * (n - 1)), 0, n - 1)) }}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
            const to = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : by ? clamp((at ?? (by > 0 ? -1 : n)) + by, 0, n - 1) : null
            if (to === null) return
            e.preventDefault()
            setAt(to)
            say(`${days[to]}, ${signed(shape.net[to])} on ${daysBefore[to]}`)
          }}
        >
          {width > 0 && (
            <svg aria-hidden width={width} height={H} className="absolute inset-0 overflow-visible">
              {shape.ticks.map((t) => <line key={t} x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--line-2)' : 'var(--line)'} />)}
              {/* The layers rise out of the zero line once the net line has landed. */}
              <g style={{ transformOrigin: `0px ${zero}px`, transform: leaping ? 'scaleY(0)' : 'scaleY(1)', opacity: leaping ? 0 : 1, transition: leaping ? 'none' : 'transform 620ms cubic-bezier(0.32, 0.72, 0, 1), opacity 300ms' }}>
                {shape.bands.map((b, j) => (
                  <path
                    key={j}
                    d={band(b)}
                    fill={SLOTS[j]}
                    stroke="var(--surface)"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                    className="transition-[fill-opacity] duration-200"
                    fillOpacity={part === null || part === j ? 0.88 : 0.22}
                  />
                ))}
              </g>
              <path d={smooth(pts(shape.net))} fill="none" stroke="var(--surface)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" className={leaping ? 'opacity-0' : undefined} />
              <path d={smooth(pts(shape.net))} fill="none" stroke="var(--k-net)" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={leaping ? 'opacity-0' : undefined} />
              {!leaping && <circle cx={x(n - 1)} cy={y(net)} r={4.5} fill="var(--k-net)" stroke="var(--surface)" strokeWidth={2} />}
              {at !== null && (
                <g>
                  <line x1={x(at)} x2={x(at)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--line-2)" />
                  <circle cx={x(at)} cy={y(shape.net[at])} r={5} fill="var(--k-net)" stroke="var(--surface)" strokeWidth={2} />
                </g>
              )}
            </svg>
          )}
          {shape.ticks.map((t) => <span key={t} aria-hidden className="nums absolute left-0 -translate-y-1/2 text-[12px] text-ink-3" style={{ top: y(t) }}>{t > 0 ? '+' : t < 0 ? '−' : ''}{kpi.short(Math.abs(t))}</span>)}
          {marks.map((i) => (
            <span key={i} aria-hidden className={cn('absolute bottom-0 text-[12px] whitespace-nowrap text-ink-3', i === n - 1 ? '-translate-x-full' : i > 0 && '-translate-x-1/2')} style={{ left: x(i) }}>{days[i]}</span>
          ))}
          {at !== null && (
            <div aria-hidden className={cn('pointer-events-none absolute top-0 z-10 min-w-36 rounded-lg bg-raised px-2.5 py-2 text-[12px] shadow-2', flip ? '-translate-x-[calc(100%+12px)]' : 'translate-x-3')} style={{ left: tipLeft }}>
              <p className="text-ink-3">{days[at]} against {daysBefore[at]}</p>
              <p className="nums mt-1 flex items-center justify-between gap-3 text-[13px] font-medium whitespace-nowrap"><span className="flex items-center gap-2"><span className="h-0.5 w-3 rounded-full bg-[var(--k-net)]" />{signed(shape.net[at])}</span></p>
              {kpi.parts.map((p, j) => (
                <p key={p.label} className="nums mt-0.5 flex items-center justify-between gap-4 whitespace-nowrap text-ink-2">
                  <span className="flex items-center gap-2"><span className="h-0.5 w-3 rounded-full" style={{ background: SLOTS[j] }} />{p.label}</span>
                  <span className="text-ink">{signed(shape.parts[j][at])}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="min-w-0 self-center">
        <p className="px-2.5 text-[13px] text-ink-2">By {kpi.by}</p>
        <ul className="mt-2 space-y-0.5" onPointerLeave={() => setPart(null)}>
          {kpi.parts.map((p, j) => (
            <li key={p.label}>
              <button
                type="button"
                aria-pressed={part === j}
                onPointerEnter={() => setPart(j)}
                onFocus={() => setPart(j)}
                onBlur={() => setPart(null)}
                onClick={() => setPart(part === j ? null : j)}
                className={cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors duration-150', part === j ? 'bg-hover' : 'hover:bg-hover')}
              >
                <span aria-hidden className="size-2.5 shrink-0 rounded-[3px] transition-opacity duration-150" style={{ background: SLOTS[j], opacity: part === null || part === j ? 1 : 0.35 }} />
                <span className={cn('min-w-0 flex-1 truncate', part === j ? 'text-ink' : 'text-ink-2')}>{p.label}</span>
                <span className={cn('nums shrink-0 font-medium', good(end[j]) ? 'text-ink' : 'text-ink')}>{signed(end[j])}</span>
              </button>
            </li>
          ))}
          <li className="mx-2.5 mt-1.5 flex items-center gap-2.5 border-t border-line pt-2.5 text-[13px]">
            <span aria-hidden className="h-0.5 w-2.5 shrink-0 rounded-full bg-[var(--k-net)]" />
            <span className="flex-1 text-ink-2">All together</span>
            <span className="nums font-semibold">{signed(net)}</span>
          </li>
        </ul>
      </div>
    </div>
  )
}

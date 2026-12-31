'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, animate, motion } from 'motion/react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { cn } from './lib/cn'
import { clamp } from './lib/format'
import { ease, enter, exit } from './lib/motion'
import { axis, change, smooth } from './lib/series'
import { useStill } from './lib/still'

export type Layer = { name: string; values: number[] }
type Props = {
  title: string
  /** One label per point, like "Jun 29". */
  weeks: string[]
  /** Bottom of the stack first. Up to four, so every color stays told apart. */
  layers: Layer[]
  format: (v: number) => string
  short: (v: number) => string
}

const H = 248
const PAD = { top: 10, bottom: 26, left: 40, right: 8 }
/* Four slots, checked for color-blind separation in this order, light and dark. */
const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)']

type Stack = { lo: number[]; hi: number[] }[]

function stackFor(layers: Layer[], order: number[]): Stack {
  const out: Stack = layers.map(() => ({ lo: [], hi: [] }))
  const n = layers[0].values.length
  for (let i = 0; i < n; i++) {
    let base = 0
    for (const k of order) {
      out[k].lo[i] = base
      base += layers[k].values[i]
      out[k].hi[i] = base
    }
  }
  return out
}

/**
 * In a stacked area only the bottom layer can be read, because every other
 * one floats on the ones below it. Pick a layer here and the stack reshuffles
 * so that layer sits on the floor, measured from zero, and the scale zooms to
 * it while the others lift away. Pick it again and they settle back on top.
 */
export function ChartLayers({ title, weeks, layers, format, short }: Props) {
  const [pick, setPick] = useState<number | null>(null)
  const [width, setWidth] = useState(0)
  const [at, setAt] = useState<number | null>(null)
  const [, setFrame] = useState(0)
  const plot = useRef<HTMLDivElement>(null)
  const still = useStill()
  const [say, region] = useAnnouncer()
  const clip = useId().replace(/:/g, '')

  const n = weeks.length
  const natural = useMemo(() => layers.map((_, i) => i), [layers])
  const shown = useRef<Stack>(stackFor(layers, natural))
  const run = useRef<ReturnType<typeof animate> | null>(null)

  useLayoutEffect(() => {
    if (!plot.current) return
    setWidth(plot.current.clientWidth)
    const seen = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    seen.observe(plot.current)
    return () => seen.disconnect()
  }, [])

  const totals = useMemo(() => weeks.map((_, i) => layers.reduce((t, l) => t + l.values[i], 0)), [weeks, layers])
  const nice = (k: number | null) => axis(Math.max(...(k === null ? totals : layers[k].values)), 4)
  const ticks = nice(pick)
  /* The scale zooms to the picked layer, so its own rise or fall fills the plot. */
  const scale = useRef(0)
  if (!scale.current) scale.current = nice(null).at(-1)!
  const max = scale.current
  const inner = Math.max(0, width - PAD.left - PAD.right)
  const x = (i: number) => PAD.left + (i / (n - 1)) * inner
  const y = (v: number) => PAD.top + (1 - v / max) * (H - PAD.top - PAD.bottom)

  /* The picked layer moves to the bottom; the others keep their order above it. */
  const choose = (k: number | null) => {
    const next = k === pick ? null : k
    setPick(next)
    const order = next === null ? natural : [next, ...natural.filter((i) => i !== next)]
    const from = shown.current.map((s) => ({ lo: [...s.lo], hi: [...s.hi] }))
    const to = stackFor(layers, order)
    const fromMax = scale.current
    const toMax = nice(next).at(-1)!
    run.current?.stop()
    if (still) { shown.current = to; scale.current = toMax; setFrame((f) => f + 1) }
    else {
      run.current = animate(0, 1, {
        duration: 0.62,
        ease,
        onUpdate: (t) => {
          scale.current = fromMax + (toMax - fromMax) * t
          shown.current = from.map((s, j) => ({ lo: s.lo.map((v, i) => v + (to[j].lo[i] - v) * t), hi: s.hi.map((v, i) => v + (to[j].hi[i] - v) * t) }))
          setFrame((f) => f + 1)
        },
      })
    }
    if (next === null) say('All layers stacked')
    else {
      const l = layers[next]
      const d = change(l.values[n - 1], l.values[0])
      say(`${l.name} on the floor. ${format(l.values[n - 1])} in the week of ${weeks[n - 1]}, ${d === null ? '' : `${d >= 0 ? 'up' : 'down'} ${Math.abs(d)}% since ${weeks[0]}`}`)
    }
  }

  const area = (s: Stack[number]) => {
    if (!inner) return ''
    const top = smooth(s.hi.map((v, i) => [x(i), y(v)]))
    const bottom = smooth(s.lo.map((v, i) => [x(i), y(v)]).reverse() as [number, number][])
    return `${top}L${bottom.slice(1)}Z`
  }

  const focus = pick === null ? null : layers[pick]
  const series = focus ? focus.values : totals
  const now = series[at ?? n - 1]
  const delta = change(series[at ?? n - 1], series[0])
  const index = (clientX: number) => { const r = plot.current!.getBoundingClientRect(); return clamp(Math.round(((clientX - r.left - PAD.left) / inner) * (n - 1)), 0, n - 1) }
  const order = pick === null ? natural : [pick, ...natural.filter((i) => i !== pick)]

  return (
    <Kit>
      <section
        aria-label={title}
        className={cn(
          'w-full max-w-[760px] rounded-2xl bg-surface p-5 shadow-1 sm:p-6',
          '[--c1:oklch(0.5_0.105_228)] [--c2:oklch(0.74_0.13_170)] [--c3:oklch(0.62_0.12_295)] [--c4:oklch(0.78_0.13_75)]',
          'dark:[--c1:oklch(0.6_0.11_232)] dark:[--c2:oklch(0.68_0.13_165)] dark:[--c3:oklch(0.66_0.13_300)] dark:[--c4:oklch(0.69_0.13_72)]',
        )}
      >
        <h3 className="text-[14px] text-ink-2">{focus ? <>{title.split(',')[0]}, <span className="text-ink">{focus.name}</span></> : title}</h3>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5">
          <RollingNumber value={format(now)} instant={at !== null} className="text-[34px] leading-10 font-semibold tracking-[-0.025em]" />
          {delta !== null && (
            <span className={cn('nums inline-flex items-center gap-0.5 text-[14px] font-medium', delta >= 0 ? 'text-ok' : 'text-bad')}>
              {delta >= 0 ? <ArrowUp aria-label="Up" className="size-3.5" /> : <ArrowDown aria-label="Down" className="size-3.5" />}
              {Math.abs(delta)}%<span className="ml-1 font-normal text-ink-3">{at === null ? `since ${weeks[0]}` : `week of ${weeks[at]}, against ${weeks[0]}`}</span>
            </span>
          )}
        </p>

        <div
          ref={plot}
          role="slider"
          tabIndex={0}
          aria-label={`${title}. Arrow keys read each week`}
          aria-valuemin={0}
          aria-valuemax={n - 1}
          aria-valuenow={at ?? n - 1}
          aria-valuetext={`Week of ${weeks[at ?? n - 1]}: ${order.slice().reverse().map((k) => `${layers[k].name} ${format(layers[k].values[at ?? n - 1])}`).join(', ')}`}
          className="relative mt-4 cursor-crosshair touch-pan-y rounded-lg select-none focus-visible:outline-offset-4"
          style={{ height: H }}
          onPointerMove={(e) => e.pointerType === 'mouse' && setAt(index(e.clientX))}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onClick={(e) => {
            /* Clicking inside a band picks that band. */
            const i = index(e.clientX)
            const r = plot.current!.getBoundingClientRect()
            const v = (1 - (e.clientY - r.top - PAD.top) / (H - PAD.top - PAD.bottom)) * max
            const hit = layers.findIndex((_, k) => v >= shown.current[k].lo[i] && v <= shown.current[k].hi[i])
            if (hit >= 0) choose(hit)
          }}
          onKeyDown={(e) => {
            const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
            const to = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : by ? clamp((at ?? n) + by, 0, n - 1) : null
            if (e.key === 'Escape' && pick !== null) { choose(null); return }
            if (to === null) return
            e.preventDefault()
            setAt(to)
          }}
        >
          <svg aria-hidden width={width} height={H} className="absolute inset-0 overflow-visible">
            <defs><clipPath id={clip}><rect x={0} y={PAD.top - 2} width={width} height={H - PAD.top - PAD.bottom + 4} /></clipPath></defs>
            {ticks.map((t) => <line key={t} x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" opacity={y(t) < PAD.top - 1 ? 0 : 1} />)}
            <g clipPath={`url(#${clip})`}>
            {layers.map((l, k) => (
              <path
                key={l.name}
                d={area(shown.current[k])}
                fill={COLORS[k]}
                stroke="var(--surface)"
                strokeWidth={2}
                strokeLinejoin="round"
                className="cursor-pointer transition-opacity duration-300"
                opacity={pick === null || pick === k ? 1 : 0}
              />
            ))}
            </g>
            {at !== null && inner > 0 && (
              <g>
                <line x1={x(at)} x2={x(at)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--ink)" strokeOpacity={0.35} />
                {layers.map((l, k) => (pick === null || pick === k) && y(shown.current[k].hi[at]) >= PAD.top - 1 && (
                  <circle key={l.name} cx={x(at)} cy={y(shown.current[k].hi[at])} r={4} fill={COLORS[k]} stroke="var(--surface)" strokeWidth={2} />
                ))}
              </g>
            )}
          </svg>
          {ticks.map((t) => <span key={t} aria-hidden className={cn('nums absolute left-0 -translate-y-1/2 text-[12px] text-ink-3', y(t) < PAD.top - 1 && 'opacity-0')} style={{ top: y(t) }}>{short(t)}</span>)}
          {inner > 0 && [0, Math.round((n - 1) / 2), n - 1].map((i, j) => (
            <span key={i} aria-hidden className={cn('nums absolute bottom-0 text-[12px] whitespace-nowrap text-ink-3', j === 2 ? '-translate-x-full' : j === 1 && '-translate-x-1/2')} style={{ left: x(i) }}>{weeks[i]}</span>
          ))}

          <AnimatePresence>
            {at !== null && inner > 0 && (
              <motion.div
                aria-hidden
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: enter }}
                exit={{ opacity: 0, transition: exit }}
                className="pointer-events-none absolute top-2 z-10 w-[184px] rounded-lg bg-raised p-2.5 text-[12.5px] shadow-2"
                style={{ left: x(at) + 196 > width ? x(at) - 196 : x(at) + 12 }}
              >
                <p className="nums mb-1.5 text-ink-3">Week of {weeks[at]}</p>
                {order.slice().reverse().map((k) => (
                  <p key={k} className={cn('flex items-center gap-2 leading-[22px]', pick !== null && pick !== k && 'text-ink-3')}>
                    <span className="size-2 shrink-0 rounded-[2px]" style={{ background: COLORS[k], opacity: pick === null || pick === k ? 1 : 0.4 }} />
                    <span className="truncate">{layers[k].name}</span>
                    <span className={cn('nums ml-auto', pick === k ? 'font-semibold text-ink' : 'font-medium')}>{format(layers[k].values[at])}</span>
                  </p>
                ))}
                <p className="mt-1 flex border-t border-line pt-1.5 leading-[20px] text-ink-2"><span>All together</span><span className="nums ml-auto font-medium text-ink">{format(totals[at])}</span></p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {layers.map((l, k) => (
            <button
              key={l.name}
              type="button"
              aria-pressed={pick === k}
              onClick={() => choose(k)}
              className={cn(
                'press inline-flex h-8 items-center gap-2 rounded-lg px-2.5 text-[13px] transition-[background-color,color,box-shadow,opacity] duration-150',
                pick === k ? 'bg-raised font-medium text-ink shadow-1' : 'text-ink-2 hover:bg-hover hover:text-ink',
                pick !== null && pick !== k && 'opacity-60',
              )}
            >
              <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: COLORS[k] }} />
              {l.name}
            </button>
          ))}
          <span className="ml-auto text-[13px] text-ink-3 max-sm:hidden">{pick === null ? 'Pick a layer to read it on its own' : 'Pick it again to stack them back'}</span>
        </div>
        {region}
      </section>
    </Kit>
  )
}

'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowDown, ArrowUp } from 'lucide-react'
import { animate } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { clamp } from './lib/format'
import { ease } from './lib/motion'
import { axis, change, sample, smooth, sum, type Point } from './lib/series'
import { useStill } from './lib/still'

export type Range = { id: string; label: string; now: Point[]; before: Point[]; beforeLabel: string }
type Props = { title: string; ranges: Range[]; format: (v: number) => string; short: (v: number) => string }

const H = 200
const PAD = { top: 12, bottom: 26, left: 44, right: 10 }
const N = 72

/** Drag across any stretch to total it and compare it with the same stretch before. */
export function TrendChart({ title, ranges, format, short }: Props) {
  const [id, setId] = useState(ranges[0].id)
  const [width, setWidth] = useState(0)
  const [at, setAt] = useState<number | null>(null)
  const [pick, setPick] = useState<[number, number] | null>(null)
  const [table, setTable] = useState(false)
  const plot = useRef<HTMLDivElement>(null)
  const paths = useRef<{ now: SVGPathElement | null; area: SVGPathElement | null; before: SVGPathElement | null }>({ now: null, area: null, before: null })
  const drawn = useRef<{ now: number[]; before: number[] } | null>(null)
  const from = useRef<number | null>(null)
  const still = useStill()
  const [say, region] = useAnnouncer()

  const range = ranges.find((r) => r.id === id)!
  const { now, before } = range
  const n = now.length
  const ticks = useMemo(() => axis(Math.max(...now.map((p) => p.value), ...before.map((p) => p.value))), [now, before])
  const max = ticks.at(-1)!
  const inner = Math.max(0, width - PAD.left - PAD.right)
  const x = (i: number) => PAD.left + (i / (n - 1)) * inner
  const y = (v: number) => PAD.top + (1 - v / max) * (H - PAD.top - PAD.bottom)

  useLayoutEffect(() => {
    if (!plot.current) return
    /* Measured before the first frame, so it never shows at the wrong size. */
    setWidth(plot.current.clientWidth)
    const seen = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    seen.observe(plot.current)
    return () => seen.disconnect()
  }, [table])

  /* Changing the range morphs the same line, height by height. Resizing redraws it at once. */
  const lastId = useRef(id)
  useLayoutEffect(() => {
    if (!inner || !paths.current.now) return
    const goal = { now: sample(now.map((p) => y(p.value)), N), before: sample(before.map((p) => y(p.value)), N) }
    const paint = (s: { now: number[]; before: number[] }) => {
      drawn.current = s
      const line = (v: number[]) => smooth(v.map((h, i) => [PAD.left + (i / (v.length - 1)) * inner, h]))
      const d = line(s.now)
      paths.current.now?.setAttribute('d', d)
      paths.current.area?.setAttribute('d', `${d}L${PAD.left + inner},${H - PAD.bottom}L${PAD.left},${H - PAD.bottom}Z`)
      paths.current.before?.setAttribute('d', line(s.before))
    }
    const start = drawn.current
    const changed = lastId.current !== id
    lastId.current = id
    const exact = () => { paint({ now: now.map((p) => y(p.value)), before: before.map((p) => y(p.value)) }); drawn.current = goal }
    if (!start || !changed || still) return exact()
    const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)
    const run = animate(0, 1, { duration: 0.42, ease, onUpdate: (t) => paint({ now: mix(start.now, goal.now, t), before: mix(start.before, goal.before, t) }), onComplete: exact })
    return () => run.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, inner, now, before, table])

  useEffect(() => {
    if (!pick) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { from.current = null; setPick(null) } }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [pick])

  const [a, b] = pick ? [Math.min(...pick), Math.max(...pick)] : at !== null ? [at, at] : [0, n - 1]
  const total = sum(now.slice(a, b + 1).map((p) => p.value))
  const was = sum(before.slice(a, b + 1).map((p) => p.value))
  const diff = change(total, was)
  const whole = a === 0 && b === n - 1
  const caption = whole ? range.label : a === b ? now[a].label : `${now[a].label} to ${now[b].label}`

  const index = (clientX: number) => { const r = plot.current!.getBoundingClientRect(); return clamp(Math.round(((clientX - r.left - PAD.left) / inner) * (n - 1)), 0, n - 1) }
  const tell = (i: number, j = i) => { const t = sum(now.slice(Math.min(i, j), Math.max(i, j) + 1).map((p) => p.value)); say(`${i === j ? now[i].label : `${now[Math.min(i, j)].label} to ${now[Math.max(i, j)].label}`}, ${format(t)}`) }
  const gap = Math.max(1, Math.ceil((n - 1) / (width < 420 ? 2 : 4)))
  const marks = Array.from({ length: Math.floor((n - 1) / gap) + 1 }, (_, k) => k * gap)

  return (
    <Kit>
      <section aria-label={title} className="@container w-full max-w-[680px] rounded-2xl bg-surface p-5 shadow-1">
        <div className="flex items-start justify-between gap-4 max-sm:flex-col-reverse">
          <div>
            <h3 className="text-ink-2">{title}, <span className="text-ink">{caption}</span></h3>
            <p className="mt-0.5 flex items-baseline gap-2.5">
              <RollingNumber value={format(total)} instant={at !== null || !!pick} className="text-[28px] leading-9 font-semibold tracking-[-0.02em]" />
              {diff !== null && (
                <span className={cn('nums inline-flex items-center gap-0.5 text-[13px] font-medium', diff > 0 ? 'text-ok' : diff < 0 ? 'text-bad' : 'text-ink-2')}>
                  {diff > 0 ? <ArrowUp aria-label="Up" className="size-3.5" /> : diff < 0 ? <ArrowDown aria-label="Down" className="size-3.5" /> : null}{Math.abs(diff)}%
                  <span className="ml-1 font-normal whitespace-nowrap text-ink-3 sm:@max-[430px]:hidden">from {format(was)}</span>
                </span>
              )}
            </p>
          </div>
          <div role="radiogroup" aria-label="Period" className="flex shrink-0 rounded-lg bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--line)]">
            {ranges.map((r, i) => (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={r.id === id}
                tabIndex={r.id === id ? 0 : -1}
                onClick={() => { setId(r.id); setPick(null); setAt(null) }}
                onKeyDown={(e) => {
                  const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
                  if (!by) return
                  const next = (i + by + ranges.length) % ranges.length
                  setId(ranges[next].id)
                  setPick(null)
                  ;(e.currentTarget.parentElement!.children[next] as HTMLElement).focus()
                }}
                className={cn('h-7 rounded-md px-2.5 text-[13px] transition-[background-color,color,box-shadow] duration-150', r.id === id ? 'bg-raised font-medium shadow-1' : 'text-ink-2 hover:text-ink')}
              >
                {r.id}
              </button>
            ))}
          </div>
        </div>

        {table ? (
          <div className="mt-4 h-[200px] overflow-y-auto rounded-lg shadow-[inset_0_0_0_1px_var(--line)]" tabIndex={0} role="region" aria-label={`${title} as a table`}>
            <table className="nums w-full text-[13px]">
              <thead className="sticky top-0 bg-sunken text-ink-2"><tr><th className="px-3 py-1.5 text-left font-medium">When</th><th className="px-3 py-1.5 text-right font-medium">Now</th><th className="px-3 py-1.5 text-right font-medium">{range.beforeLabel}</th></tr></thead>
              <tbody>{now.map((p, i) => <tr key={p.label} className="border-t border-line"><td className="px-3 py-1.5">{p.label}</td><td className="px-3 py-1.5 text-right">{format(p.value)}</td><td className="px-3 py-1.5 text-right text-ink-2">{format(before[i]?.value ?? 0)}</td></tr>)}</tbody>
            </table>
          </div>
        ) : (
          <div
            ref={plot}
            role="slider"
            tabIndex={0}
            aria-label={`${title}. Arrow keys read each point, Shift and arrows select a stretch`}
            aria-valuemin={0}
            aria-valuemax={n - 1}
            aria-valuenow={at ?? n - 1}
            aria-valuetext={`${caption}, ${format(total)}`}
            className={cn('relative mt-4 h-[200px] cursor-crosshair touch-pan-y rounded-lg select-none focus-visible:outline-offset-4')}
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              from.current = index(e.clientX)
              setPick(null)
              setAt(from.current)
            }}
            onPointerMove={(e) => {
              const i = index(e.clientX)
              setAt(i)
              if (from.current !== null && i !== from.current) setPick([from.current, i])
              else if (from.current !== null && pick) setPick([from.current, i])
            }}
            onPointerUp={() => { if (pick && from.current !== null) tell(...pick); from.current = null }}
            onPointerCancel={() => { from.current = null; setPick(null); setAt(null) }}
            onPointerLeave={() => from.current === null && setAt(null)}
            onBlur={() => setAt(null)}
            onKeyDown={(e) => {
              const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
              const to = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : by ? clamp((at ?? (by > 0 ? -1 : n)) + by, 0, n - 1) : null
              if (to === null) return
              e.preventDefault()
              setAt(to)
              if (e.shiftKey) { const start = pick?.[0] ?? at ?? to; setPick([start, to]); tell(start, to) } else { setPick(null); tell(to) }
            }}
          >
            <svg aria-hidden width={width} height={H} className="absolute inset-0 overflow-visible">
              {ticks.map((t) => <line key={t} x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />)}
              {pick && <rect x={x(a)} width={Math.max(0, x(b) - x(a))} y={PAD.top} height={H - PAD.top - PAD.bottom} fill="var(--live)" opacity={0.42} />}
              <path ref={(el) => { paths.current.area = el }} fill="var(--ink)" opacity={0.055} />
              <path ref={(el) => { paths.current.before = el }} fill="none" stroke="var(--ink-3)" strokeOpacity={0.5} strokeWidth={1.5} strokeLinecap="round" />
              <path ref={(el) => { paths.current.now = el }} fill="none" stroke="var(--ink)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              {at !== null && inner > 0 && (
                <g>
                  <line x1={x(at)} x2={x(at)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--line-2)" />
                  {before[at] && <circle cx={x(at)} cy={y(before[at].value)} r={3.5} fill="var(--ink-3)" stroke="var(--surface)" strokeWidth={2} />}
                  <circle cx={x(at)} cy={y(now[at].value)} r={5} fill="var(--ink)" stroke="var(--surface)" strokeWidth={2} />
                </g>
              )}
            </svg>
            {ticks.map((t) => <span key={t} aria-hidden className="nums absolute left-0 -translate-y-1/2 text-[12px] text-ink-3" style={{ top: y(t) }}>{short(t)}</span>)}
            {marks.map((i) => (
              <span key={i} aria-hidden className={cn('absolute bottom-0 text-[12px] whitespace-nowrap text-ink-3', i === n - 1 ? '-translate-x-full' : i > 0 && '-translate-x-1/2')} style={{ left: x(i) }}>{now[i].label}</span>
            ))}
          </div>
        )}

        <div className="mt-3 flex min-h-7 items-center justify-between gap-3 text-[13px] text-ink-2">
          <ul className="flex gap-4">
            <li className="flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 rounded-full bg-ink" />{range.label}</li>
            <li className="flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 rounded-full bg-ink-3/50" />{range.beforeLabel}</li>
          </ul>
          <div className="flex items-center gap-1">
            <Swap id={pick ? 'clear' : 'none'} align="end">{pick ? <Button size="sm" variant="ghost" onClick={() => setPick(null)}>Clear selection</Button> : null}</Swap>
            {/* No room for both in a narrow card, so clearing comes first. */}
            <Button size="sm" variant="ghost" aria-pressed={table} className={pick ? '@max-[460px]:hidden' : undefined} onClick={() => { setTable((t) => !t); setPick(null) }}>{table ? 'Show chart' : 'Show table'}</Button>
          </div>
        </div>
        {region}
      </section>
    </Kit>
  )
}

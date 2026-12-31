'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { clamp } from './lib/format'
import { enter, exit, move } from './lib/motion'
import { axis, change, smooth, sum } from './lib/series'
import { useStill } from './lib/still'

export type Thing = { name: string; values: number[] }
type Props = {
  title: string
  /** One label per value, shared by every series. */
  days: string[]
  things: Thing[]
  /** What one value counts, for the scale note: "check-ins a day". */
  unit: string
  format: (v: number) => string
}

type Scale = 'shared' | 'own'
const W = 100
const H = 48

/* A week that strays from its own last month by this much gets a word, not just a wiggle. */
const STRAY = 0.15

/**
 * Twelve sparklines are easy to draw and hard to read: each one has its own
 * scale, so a flat gym looks as busy as a packed one, and nobody can line up
 * the same day across them. These share one scale by default and say so,
 * share one cursor so a day reads across all twelve at once, and say in words
 * which ones are out of step with their own usual.
 */
export function ChartGrid({ title, days, things, unit, format }: Props) {
  const [at, setAt] = useState<number | null>(null)
  const [scale, setScale] = useState<Scale>('shared')
  const still = useStill()
  const pill = useId()
  const [say, region] = useAnnouncer()
  const n = days.length
  const top = useMemo(() => axis(Math.max(...things.flatMap((t) => t.values)), 6).at(-1)!, [things])

  const rows = useMemo(() => things.map((t) => {
    const week = sum(t.values.slice(-7))
    const prior = sum(t.values.slice(-14, -7))
    const usual = sum(t.values.slice(-35, -7)) / 4
    const stray = usual ? (week - usual) / usual : 0
    return { ...t, week, delta: change(week, prior), stray: Math.abs(stray) >= STRAY ? Math.sign(stray) : 0 }
  }), [things])

  const shape = (values: number[]) => {
    /* Own scale runs from each series' low to its high, which is what makes shapes comparable. */
    const lo = scale === 'shared' ? 0 : Math.min(...values) * 0.92
    const hi = scale === 'shared' ? top : Math.max(...values) * 1.02
    const at = (v: number) => H - ((v - lo) / (hi - lo)) * (H - 2)
    return { line: smooth(values.map((v, i): [number, number] => [(i / (n - 1)) * W, at(v)])), y: (v: number) => at(v) / H }
  }

  const label = at === null ? `${days[n - 7]} to ${days[n - 1]}` : days[at]
  const tell = (i: number) => say(`${days[i]}. ${rows.map((r) => `${r.name} ${format(r.values[i])}`).join(', ')}`)

  return (
    <Kit>
      <section aria-label={title} className="@container w-full max-w-[960px] rounded-2xl bg-surface p-5 shadow-1 sm:p-6 [--c1:oklch(0.5_0.105_228)] dark:[--c1:oklch(0.62_0.11_232)]">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h3 className="text-[14px] text-ink-2">{title}</h3>
            <p className="nums mt-1 text-[24px] leading-8 font-semibold tracking-[-0.02em]">
              <Swap id={label}>{at === null ? 'This week' : days[at]}</Swap>
            </p>
          </div>
          <div role="radiogroup" aria-label="Scale" className="flex shrink-0 rounded-lg bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--line)]">
            {(['shared', 'own'] as const).map((s, i) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={scale === s}
                tabIndex={scale === s ? 0 : -1}
                onClick={() => { setScale(s); say(s === 'shared' ? 'One scale for all, sizes compare' : 'Each chart fills its own height, shapes compare') }}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
                  e.preventDefault()
                  const next = i === 0 ? 'own' : 'shared'
                  setScale(next)
                  ;(e.currentTarget.parentElement!.children[i === 0 ? 1 : 0] as HTMLElement).focus()
                }}
                className={cn('relative h-7 rounded-md px-3 text-[13px] transition-colors duration-150', scale === s ? 'font-medium text-ink' : 'text-ink-2 hover:text-ink')}
              >
                {scale === s && <motion.span layoutId={pill} transition={move} className="absolute inset-0 rounded-md bg-raised shadow-1" />}
                <span className="relative">{s === 'shared' ? 'One scale' : 'Own scale'}</span>
              </button>
            ))}
          </div>
        </div>

        <div
          role="slider"
          tabIndex={0}
          aria-label={`${title}. Arrow keys move every chart to the same day`}
          aria-valuemin={0}
          aria-valuemax={n - 1}
          aria-valuenow={at ?? n - 1}
          aria-valuetext={label}
          className="mt-5 grid touch-pan-y grid-cols-2 gap-2 rounded-xl select-none focus-visible:outline-offset-4 @[520px]:grid-cols-3 @[760px]:grid-cols-4"
          onPointerLeave={(e) => e.pointerType === 'mouse' && setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
            const to = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key === 'Escape' ? null : by ? clamp((at ?? n) + by * (e.shiftKey ? 7 : 1), 0, n - 1) : undefined
            if (to === undefined) return
            e.preventDefault()
            setAt(to)
            if (to !== null) tell(to)
          }}
        >
          {rows.map((r) => {
            const s = shape(r.values)
            const value = at === null ? r.week : r.values[at]
            return (
              <div
                key={r.name}
                className="relative cursor-crosshair rounded-xl bg-sunken p-3 pb-3"
                onPointerMove={(e) => {
                  const box = e.currentTarget.querySelector('[data-plot]')!.getBoundingClientRect()
                  setAt(clamp(Math.round(((e.clientX - box.left) / box.width) * (n - 1)), 0, n - 1))
                }}
                onPointerDown={(e) => { if (e.pointerType !== 'mouse') { const box = e.currentTarget.querySelector('[data-plot]')!.getBoundingClientRect(); const i = clamp(Math.round(((e.clientX - box.left) / box.width) * (n - 1)), 0, n - 1); setAt(i) } }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13px] text-ink-2">{r.name}</span>
                  {r.stray !== 0 && at === null && (
                    <span className={cn('inline-flex shrink-0 items-center gap-1 text-[12px] font-medium', r.stray < 0 ? 'text-warn' : 'text-ok')}>
                      {r.stray < 0 ? <TrendingDown aria-hidden className="size-3.5" /> : <TrendingUp aria-hidden className="size-3.5" />}
                      {r.stray < 0 ? 'Quiet' : 'Busy'}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-baseline gap-1.5">
                  <RollingNumber value={format(value)} instant={at !== null} className="text-[20px] leading-7 font-semibold tracking-[-0.01em]" />
                  {at === null && r.delta !== null && <span className="nums text-[12px] text-ink-3">{r.delta > 0 ? '+' : r.delta < 0 ? '−' : ''}{Math.abs(r.delta)}%</span>}
                </div>
                <div data-plot className="relative mt-2.5 h-12">
                  {/* The week that earned the word, washed in its color so the reason shows at rest. */}
                  {r.stray !== 0 && (
                    <span aria-hidden className={cn('absolute -top-1 -bottom-1 right-0 rounded-[4px] transition-opacity duration-200', r.stray < 0 ? 'bg-warn-soft' : 'bg-ok-soft', at !== null && 'opacity-0')} style={{ left: `${((n - 7.5) / (n - 1)) * 100}%` }} />
                  )}
                  <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
                    <motion.path initial={false} animate={{ d: `${s.line}L${W},${H}L0,${H}Z` }} transition={still ? { duration: 0 } : move} fill="var(--c1)" opacity={0.1} />
                    <motion.path initial={false} animate={{ d: s.line }} transition={still ? { duration: 0 } : move} fill="none" stroke="var(--c1)" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  </svg>
                  {/* The cursor is drawn in HTML so the dot stays round on a stretched plot. */}
                  {at !== null && (
                    <>
                      <span aria-hidden className="absolute -top-1 -bottom-1 w-px -translate-x-1/2 bg-line-2" style={{ left: `${(at / (n - 1)) * 100}%` }} />
                      <motion.span
                        aria-hidden
                        className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--c1) shadow-[0_0_0_2px_var(--sunken)]"
                        style={{ left: `${(at / (n - 1)) * 100}%` }}
                        initial={false}
                        animate={{ top: `${s.y(r.values[at]) * 100}%` }}
                        transition={still ? { duration: 0 } : move}
                      />
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px] text-ink-3">
          <Swap id={scale}>
            {scale === 'shared' ? `Every chart runs from 0 to ${format(top)} ${unit}, so sizes compare.` : 'Each chart fills its own height, so shapes compare, not sizes.'}
          </Swap>
          <AnimatePresence initial={false}>
            {at === null && (
              <motion.span key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }} className="max-sm:hidden">
                Totals for the last 7 days, against the 7 before
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        {region}
      </section>
    </Kit>
  )
}

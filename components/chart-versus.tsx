'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { useStill } from './lib/still'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { enter, exit, move } from './lib/motion'
import { change, sum } from './lib/series'

export type Row = { name: string; now: number; before: number }
type Props = {
  title: string
  rows: Row[]
  /** "this week" and "last week", or whatever the two periods are. */
  now: string
  before: string
  format: (v: number) => string
}

type View = 'now' | 'change'

/**
 * Comparing two periods usually means two bars per row, and twice the ink.
 * Here the earlier period is only a notch on each bar. Ask for the change and
 * every notch slides onto one shared line: whatever is left of each bar past
 * the line is the change, and the rows reorder from most gained to most lost.
 */
export function ChartVersus({ title, rows, now, before, format }: Props) {
  const [view, setView] = useState<View>('now')
  const [at, setAt] = useState<string | null>(null)
  const still = useStill()
  /* Rows reorder only once the bars have finished changing shape, so nothing crosses while it morphs. */
  const [sortBy, setSortBy] = useState<View>('now')
  useEffect(() => {
    if (view === sortBy) return
    const t = setTimeout(() => setSortBy(view), still ? 0 : 300)
    return () => clearTimeout(t)
  }, [view, sortBy, still])
  const [say, region] = useAnnouncer()
  const pill = useId()

  const top = Math.max(...rows.map((r) => Math.max(r.now, r.before)))
  const swing = Math.max(...rows.map((r) => Math.abs(r.now - r.before)))
  const order = [...rows].sort((a, b) => (sortBy === 'now' ? b.now - a.now : b.now - b.before - (a.now - a.before)))
  const total = sum(rows.map((r) => r.now))
  const was = sum(rows.map((r) => r.before))
  const diff = change(total, was) ?? 0
  const hot = rows.find((r) => r.name === at)
  const shown = hot ? change(hot.now, hot.before) ?? 0 : diff

  /* Both views share one track. "now" reads from the left edge; "change" from the middle. */
  const geo = (r: Row) => {
    /* Room is kept past the longest bar for its label. */
    if (view === 'now') return { left: 0, width: (r.now / top) * 84, notch: (r.before / top) * 84 }
    const d = ((r.now - r.before) / swing) * 36
    return { left: d >= 0 ? 50 : 50 + d, width: Math.abs(d), notch: 50 }
  }

  const pick = (v: View) => {
    setView(v)
    const best = [...rows].sort((a, b) => b.now - b.before - (a.now - a.before))
    say(v === 'now' ? `Showing ${now}, most first` : `Showing change on ${before}. Most gained: ${best[0].name}. Most lost: ${best.at(-1)!.name}`)
  }

  return (
    <Kit>
      <section aria-label={title} className="w-full max-w-[640px] rounded-2xl bg-surface p-5 shadow-1 sm:p-6 [--up:oklch(0.5_0.105_228)] [--down:oklch(0.78_0.13_75)] dark:[--up:oklch(0.62_0.11_232)] dark:[--down:oklch(0.7_0.13_72)]">
        <div className="flex items-start justify-between gap-4 max-[460px]:flex-col">
          {/* Pointing at a shop swaps the headline to that shop, so the numbers never need a tooltip over the bars. */}
          <div>
            <h3 className="text-[14px] text-ink-2">{hot ? <>{title.split(',')[0]}, <span className="text-ink">{hot.name}</span></> : title}</h3>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5">
              <RollingNumber value={format(hot ? hot.now : total)} instant={!!hot} className="text-[34px] leading-10 font-semibold tracking-[-0.025em]" />
              <span className={cn('nums inline-flex items-center gap-0.5 text-[14px] font-medium', shown >= 0 ? 'text-ok' : 'text-bad')}>
                {shown >= 0 ? <ArrowUp aria-label="Up" className="size-3.5" /> : <ArrowDown aria-label="Down" className="size-3.5" />}
                {Math.abs(shown)}%<span className="ml-1 font-normal text-ink-3">from {format(hot ? hot.before : was)} {before}</span>
              </span>
            </p>
          </div>
          <div role="radiogroup" aria-label="Show" className="flex shrink-0 rounded-lg bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--line)]">
            {(['now', 'change'] as const).map((v, i) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                tabIndex={view === v ? 0 : -1}
                onClick={() => pick(v)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
                  e.preventDefault()
                  const next = i === 0 ? 'change' : 'now'
                  pick(next)
                  ;(e.currentTarget.parentElement!.children[i === 0 ? 1 : 0] as HTMLElement).focus()
                }}
                className={cn('relative h-7 rounded-md px-3 text-[13px] transition-colors duration-150', view === v ? 'font-medium text-ink' : 'text-ink-2 hover:text-ink')}
              >
                {view === v && <motion.span layoutId={pill} transition={move} className="absolute inset-0 rounded-md bg-raised shadow-1" />}
                <span className="relative">{v === 'now' ? `${now[0].toUpperCase()}${now.slice(1)}` : `Change`}</span>
              </button>
            ))}
          </div>
        </div>

        <ul aria-label={view === 'now' ? `${title}, most first` : `Change on ${before}, most gained first`} className="relative mt-6">
          {/* The shared line every notch lands on. It arrives as they do. */}
          <AnimatePresence>
            {view === 'change' && (
              <motion.span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 -top-2 bottom-0 z-10 grid grid-cols-[minmax(96px,132px)_1fr] max-[460px]:grid-cols-[100px_1fr]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { ...enter, delay: 0.16 } }}
                exit={{ opacity: 0, transition: exit }}
              >
                <span />
                <span className="relative mr-1 ml-3">
                  <span className="absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2 bg-ink-3" />
                  <span className="absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full text-[12px] whitespace-nowrap text-ink-3">{before[0].toUpperCase() + before.slice(1)}</span>
                </span>
              </motion.span>
            )}
          </AnimatePresence>

          {order.map((r) => {
            const g = geo(r)
            const d = r.now - r.before
            const pct = change(r.now, r.before) ?? 0
            const up = d >= 0
            const label = `${r.name}: ${format(r.now)} ${now}, ${format(r.before)} ${before}, ${up ? 'up' : 'down'} ${Math.abs(pct)}%`
            return (
              <motion.li
                key={r.name}
                layout="position"
                transition={move}
                tabIndex={0}
                aria-label={label}
                onPointerEnter={() => setAt(r.name)}
                onPointerLeave={() => setAt(null)}
                onFocus={() => setAt(r.name)}
                onBlur={() => setAt(null)}
                className={cn('relative -mx-2 grid h-10 cursor-default grid-cols-[minmax(96px,132px)_1fr] items-center rounded-md px-2 outline-offset-0 transition-colors duration-150 max-[460px]:grid-cols-[100px_1fr]', at === r.name && 'bg-hover')}
              >
                <span className={cn('truncate pr-2 text-[13px] transition-colors duration-150', at === r.name ? 'text-ink' : 'text-ink-2')}>{r.name}</span>
                <span className="relative mr-1 ml-3 h-5">
                  <motion.span
                    aria-hidden
                    className="absolute inset-y-0"
                    initial={false}
                    animate={{
                      left: `${g.left}%`,
                      width: `${g.width}%`,
                      backgroundColor: view === 'now' || up ? 'var(--up)' : 'var(--down)',
                      borderRadius: view === 'change' && !up ? '4px 0px 0px 4px' : '0px 4px 4px 0px',
                    }}
                    transition={move}
                  />
                  {/* Last period, as a notch. Ringed in the surface color so it reads on top of the bar or beside it. */}
                  <motion.span
                    aria-hidden
                    className="absolute -inset-y-[3px] w-[2.5px] -translate-x-1/2 rounded-full bg-ink shadow-[0_0_0_2px_var(--surface)]"
                    initial={false}
                    animate={{ left: `${g.notch}%`, opacity: view === 'change' ? 0 : 1 }}
                    transition={{ left: move, opacity: { duration: 0.12, delay: view === 'change' ? 0.2 : 0 } }}
                  />
                  {/* The value rides the end of its bar: outside the tip and past the notch, or before the start when the bar grows left. */}
                  <motion.span
                    className="absolute inset-y-0 w-0"
                    initial={false}
                    animate={{ left: `${view === 'change' ? (up ? g.left + g.width : g.left) : Math.max(g.width, g.notch)}%` }}
                    transition={move}
                  >
                    <span className={cn('nums absolute top-1/2 -translate-y-1/2 text-[13px] font-medium whitespace-nowrap', view === 'change' && !up ? 'right-2' : 'left-2')}>
                      <Swap id={view} align={view === 'change' && !up ? 'end' : 'start'}>{view === 'now' ? format(r.now) : `${up ? '+' : '−'}${format(Math.abs(d))}`}</Swap>
                    </span>
                  </motion.span>
                </span>
              </motion.li>
            )
          })}
        </ul>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-2">
          <Swap id={view}>
            {view === 'now' ? (
              <span className="flex gap-4">
                <span className="flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-(--up)" />{now[0].toUpperCase() + now.slice(1)}</span>
                <span className="flex items-center gap-1.5"><span aria-hidden className="h-3.5 w-[3px] rounded-full bg-ink" />{before[0].toUpperCase() + before.slice(1)}</span>
              </span>
            ) : (
              <span className="flex gap-4">
                <span className="flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-(--up)" />More than {before}</span>
                <span className="flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-(--down)" />Fewer</span>
              </span>
            )}
          </Swap>
        </div>
        {region}
      </section>
    </Kit>
  )
}

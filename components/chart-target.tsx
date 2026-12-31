'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { CircleCheck, TrendingDown, TrendingUp } from 'lucide-react'
import { useId, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { cn } from './lib/cn'
import { enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

export type Goal = {
  id: string
  label: string
  /** Plural noun for the thing counted: "members". */
  unit: string
  target: number
  done: number
  /** The day it was reached, if it has been. */
  reached?: string
}
type Props = {
  title: string
  goals: Goal[]
  /** Days in the whole stretch, and how many have gone. */
  days: number
  today: number
  end: string
}

const R = 92
const STROKE = 14
const SIZE = (R + STROKE) * 2 + 16
const C = SIZE / 2

/* Within this share of where pace says you should be counts as on pace. */
const SLACK = 0.03

/**
 * A ring that says 67% looks fine until you notice 87% of the quarter is gone.
 * This one marks where you should be by today, draws a faint arc to where the
 * current rate actually lands by the deadline, and says in words how far
 * behind or ahead that is, and what it would take to make it.
 */
export function ChartTarget({ title, goals, days, today, end }: Props) {
  const [id, setId] = useState(goals[0].id)
  const still = useStill()
  const pill = useId()
  const [say, region] = useAnnouncer()
  const g = goals.find((x) => x.id === id)!

  const share = today / days
  const expected = Math.round(g.target * share)
  const rate = g.done / today
  const landing = Math.round(rate * days)
  const left = days - today
  const need = Math.max(0, g.target - g.done)
  const state = g.done >= g.target ? 'reached' : g.done < expected * (1 - SLACK) ? 'behind' : 'pace'
  const done = Math.min(1, g.done / g.target)
  const ahead = Math.min(1, landing / g.target)
  const t = still ? { duration: 0 } : move

  const head = state === 'reached' ? `Reached on ${g.reached}` : state === 'behind' ? `${expected - g.done} behind pace` : g.done >= expected ? 'Ahead of pace' : 'On pace'
  const body =
    state === 'reached'
      ? `${g.done} of ${g.target} ${g.unit}, with ${left} days still to go.`
      : state === 'behind'
        ? `At this rate you'll reach ${landing} by ${end}, ${g.target - landing} short. Making it takes ${(need / left).toFixed(need / left < 10 ? 1 : 0)} a day from here; so far it's been ${rate.toFixed(1)}.`
        : `At this rate you'll reach ${landing} by ${end}${landing >= g.target ? `, ${landing - g.target} past the goal` : ''}.`

  const pick = (next: string) => {
    setId(next)
    const n = goals.find((x) => x.id === next)!
    say(`${n.label}: ${n.done} of ${n.target} ${n.unit}`)
  }

  /* A point on the ring, measured clockwise from the top. */
  const at = (f: number, r: number) => [C + r * Math.sin(f * 2 * Math.PI), C - r * Math.cos(f * 2 * Math.PI)]
  const [p1x, p1y] = at(share, R - STROKE / 2 - 4)
  const [p2x, p2y] = at(share, R + STROKE / 2 + 4)
  const [lx, ly] = at(share, R + STROKE / 2 + 16)

  return (
    <Kit>
      <section aria-label={title} className="@container w-full max-w-[680px] rounded-2xl bg-surface p-5 shadow-1 sm:p-6 [--c1:oklch(0.5_0.105_228)] dark:[--c1:oklch(0.62_0.11_232)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[14px] text-ink-2">{title}</h3>
          <div role="radiogroup" aria-label="Goal" className="flex max-w-full rounded-lg bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--line)]">
            {goals.map((x, i) => (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={x.id === id}
                tabIndex={x.id === id ? 0 : -1}
                onClick={() => pick(x.id)}
                onKeyDown={(e) => {
                  const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
                  if (!by) return
                  e.preventDefault()
                  const next = (i + by + goals.length) % goals.length
                  pick(goals[next].id)
                  ;(e.currentTarget.parentElement!.children[next] as HTMLElement).focus()
                }}
                className={cn('relative h-7 truncate rounded-md px-2.5 text-[13px] transition-colors duration-150', x.id === id ? 'font-medium text-ink' : 'text-ink-2 hover:text-ink')}
              >
                {x.id === id && <motion.span layoutId={pill} transition={move} className="absolute inset-0 rounded-md bg-raised shadow-1" />}
                <span className="relative">{x.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 flex flex-col items-center gap-6 @[540px]:flex-row @[540px]:items-center @[540px]:gap-8">
          <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
            <svg aria-hidden width={SIZE} height={SIZE} className="overflow-visible">
              <circle cx={C} cy={C} r={R} fill="none" stroke="var(--sunken)" strokeWidth={STROKE} />
              <circle cx={C} cy={C} r={R} fill="none" stroke="var(--line)" strokeWidth={STROKE} />
              <g transform={`rotate(-90 ${C} ${C})`}>
                {/* Where the current rate lands by the deadline: the same color, faint, running on from what's done. */}
                <motion.circle
                  cx={C}
                  cy={C}
                  r={R}
                  fill="none"
                  stroke="var(--c1)"
                  strokeOpacity={0.28}
                  strokeWidth={STROKE}
                  strokeLinecap="round"
                  pathLength={1}
                  initial={false}
                  animate={{ strokeDasharray: `${Math.max(0.0001, ahead)} 1`, opacity: state === 'reached' ? 0 : 1 }}
                  transition={still ? t : { ...move, delay: 0.14 }}
                />
                <motion.circle
                  cx={C}
                  cy={C}
                  r={R}
                  fill="none"
                  stroke="var(--c1)"
                  strokeWidth={STROKE}
                  strokeLinecap="round"
                  pathLength={1}
                  initial={false}
                  animate={{ strokeDasharray: `${Math.max(0.0001, done)} 1` }}
                  transition={t}
                />
              </g>
              {/* Where pace says you should be by today. */}
              <AnimatePresence>
                {state !== 'reached' && (
                  <motion.line
                    x1={p1x}
                    y1={p1y}
                    x2={p2x}
                    y2={p2y}
                    stroke="var(--ink)"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: enter }}
                    exit={{ opacity: 0, transition: exit }}
                                      />
                )}
              </AnimatePresence>
            </svg>
            <AnimatePresence>
              {state !== 'reached' && (
                <motion.span
                  aria-hidden
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: enter }}
                  exit={{ opacity: 0, transition: exit }}
                  className="nums absolute -translate-x-1/2 -translate-y-1/2 rounded-md bg-surface px-1 text-[12px] whitespace-nowrap text-ink-2"
                  style={{ left: lx - 12, top: ly - 2 }}
                >
                  Pace {expected}
                </motion.span>
              )}
            </AnimatePresence>
            <div className="absolute inset-0 grid place-content-center justify-items-center text-center">
              <RollingNumber value={String(g.done)} className="text-[44px] leading-[48px] font-semibold tracking-[-0.03em]" />
              <span className="nums mt-0.5 text-[13px] text-ink-2">of {g.target} {g.unit}</span>
            </div>
          </div>

          <div className="w-full min-w-0 @[540px]:max-w-[300px]">
            <p className={cn('flex items-center gap-1.5 text-[18px] leading-6 font-semibold tracking-[-0.01em]', state === 'behind' ? 'text-warn' : 'text-ok')}>
              {state === 'reached' ? <CircleCheck aria-hidden className="size-[18px]" /> : state === 'behind' ? <TrendingDown aria-hidden className="size-[18px]" /> : <TrendingUp aria-hidden className="size-[18px]" />}
              {head}
            </p>
            <p className="mt-2 text-[14px] leading-[21px] text-pretty text-ink-2">{body}</p>
            {state !== 'reached' && (
              <ul className="mt-4 space-y-1.5 text-[13px] text-ink-2">
              <li className="flex items-center gap-2"><span aria-hidden className="h-1.5 w-4 rounded-full bg-(--c1)" />Done so far</li>
              <li className="flex items-center gap-2"><span aria-hidden className="h-1.5 w-4 rounded-full bg-(--c1) opacity-30" />Where this rate lands by {end}</li>
              <li className="flex items-center gap-2"><span aria-hidden className="ml-[7px] h-3 w-[2.5px] rounded-full bg-ink" /><span className="ml-[7px]">Where pace says you'd be today</span></li>
              </ul>
            )}
            <p className="nums mt-4 text-[12px] text-ink-3">Day {today} of {days}</p>
          </div>
        </div>
        {region}
      </section>
    </Kit>
  )
}

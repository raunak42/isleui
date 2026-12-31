'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowRight, Star } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { ease, enter, exit } from './lib/motion'
import { useStill } from './lib/still'

export type Quote = {
  name: string
  place: string
  stars: number
  /** What they bought, in a few words: "Bought M, usually M". */
  bought: string
  when: string
  text: string
  /** The words in `text` that make the point. They get marked, so you can see where the summary came from. */
  says: string
}
export type Point = {
  /** The point, as people would say it. */
  text: string
  tone: 'good' | 'mixed' | 'bad'
  /** How many reviews say this. */
  count: number
  quotes: Quote[]
}
type Props = {
  product: string
  rating: number
  total: number
  points: Point[]
  onReadAll?: (point: Point) => void
}

const TONE = {
  good: { dot: 'bg-ok', mark: 'color-mix(in oklab, var(--ok) 20%, transparent)', word: 'liked' },
  mixed: { dot: 'bg-warn', mark: 'color-mix(in oklab, var(--warn) 28%, transparent)', word: 'mixed' },
  bad: { dot: 'bg-bad', mark: 'color-mix(in oklab, var(--bad) 22%, transparent)', word: 'disliked' },
}

/**
 * Reviews boiled down to the handful of things people actually say, each with a count, and the quotes behind it.
 * Pick a point and the reviews that make it come up with the exact words marked, like someone went through them
 * with a highlighter. A summary you can check is the part the usual "customers say" box leaves out.
 */
export function StoreReviews({ product, rating, total, points, onReadAll }: Props) {
  const [pick, setPick] = useState(0)
  const id = useId()
  const [say, region] = useAnnouncer()
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const p = points[pick]
  const most = Math.max(...points.map((x) => x.count))

  const choose = (i: number, focus = false) => {
    setPick(i)
    if (focus) tabs.current[i]?.focus()
    say(`${points[i].text}. ${points[i].count} of ${total} reviews.`)
  }

  return (
    <Kit>
      <section aria-labelledby={`${id}-h`} className="grid w-full max-w-[980px] grid-cols-1 gap-2 rounded-[28px] bg-surface p-2.5 shadow-1 md:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <div className="flex min-w-0 flex-col px-4 pt-5 pb-3 sm:px-6 md:pt-7 md:pb-6">
          <h2 id={`${id}-h`} className="text-[13px] text-ink-2">What people say about the {product}</h2>
          <div className="mt-3 flex items-end gap-4">
            <p className="nums text-[64px] leading-[0.9] font-semibold tracking-[-0.04em]">{rating.toFixed(1)}</p>
            <div className="pb-1">
              <Stars value={rating} />
              <p className="nums mt-1.5 text-[13px] text-ink-3">{total} reviews</p>
            </div>
          </div>

          <div role="tablist" aria-orientation="vertical" aria-label="What reviews say" className="mt-6 -mx-2 flex flex-col gap-0.5">
            {points.map((x, i) => {
              const on = i === pick
              return (
                <button
                  key={x.text}
                  ref={(el) => { tabs.current[i] = el }}
                  type="button"
                  role="tab"
                  id={`${id}-t${i}`}
                  aria-selected={on}
                  aria-controls={`${id}-panel`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => choose(i)}
                  onKeyDown={(e) => {
                    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
                    if (e.key === 'Home') { e.preventDefault(); choose(0, true); return }
                    if (e.key === 'End') { e.preventDefault(); choose(points.length - 1, true); return }
                    if (!by) return
                    e.preventDefault()
                    choose((pick + by + points.length) % points.length, true)
                  }}
                  className={cn(
                    'press relative cursor-pointer rounded-[14px] px-3 py-2 text-left [--press-to:0.985]',
                    on ? 'text-ink' : 'text-ink-2 hover:bg-hover hover:text-ink',
                  )}
                >
                  {on && <motion.span layoutId={`${id}-on`} transition={{ type: 'spring', visualDuration: 0.26, bounce: 0 }} className="absolute inset-0 rounded-[14px] bg-raised shadow-1" />}
                  <span className="relative flex items-start gap-2.5">
                    <span aria-hidden className={cn('mt-[7px] size-1.5 shrink-0 rounded-full', TONE[x.tone].dot)} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] leading-5 font-medium text-pretty">{x.text}</span>
                      <span className="mt-2 flex items-center gap-2.5">
                        {/* How many say it, against the most-said point, so the list reads as weight as well as words. */}
                        <span aria-hidden className="h-1 flex-1 overflow-hidden rounded-full bg-sunken shadow-[inset_0_0_0_1px_var(--line)]">
                          <span className={cn('block h-full rounded-full transition-opacity duration-300', TONE[x.tone].dot, on ? 'opacity-80' : 'opacity-35')} style={{ width: `${(x.count / most) * 100}%` }} />
                        </span>
                        <span className="nums w-7 shrink-0 text-right text-[12.5px] text-ink-3">{x.count}</span>
                      </span>
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div
          id={`${id}-panel`}
          role="tabpanel"
          aria-labelledby={`${id}-t${pick}`}
          className="relative flex min-w-0 flex-col rounded-[20px] bg-sunken p-3 shadow-[inset_0_0_0_1px_var(--line)] sm:p-4"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={pick} className="flex flex-1 flex-col" exit={{ opacity: 0, transition: exit }}>
              <motion.p
                className="px-2 pt-2 pb-3.5 text-[13px] text-ink-2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: enter }}
              >
                <span className="nums font-medium text-ink">{p.count} of {total}</span> reviews say this. Three of them:
              </motion.p>
              <ul className="flex flex-col gap-2">
                {p.quotes.map((q, i) => (
                  <motion.li
                    key={q.name}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.32, ease, delay: 0.04 + i * 0.06 } }}
                    className="rounded-[16px] bg-raised px-4 pt-4 pb-3.5 shadow-1 sm:px-5"
                  >
                    <blockquote className="text-[15.5px] leading-[25px] text-pretty text-ink">
                      <Said text={q.text} says={q.says} color={TONE[p.tone].mark} delay={0.28 + i * 0.12} />
                    </blockquote>
                    <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-ink-3">
                      <span className="font-medium text-ink-2">{q.name}</span>
                      <span>{q.place}</span>
                      <span aria-hidden>·</span>
                      <span>{q.bought}</span>
                      <span className="ml-auto flex items-center gap-2">
                        <Stars value={q.stars} small />
                        <span className="nums">{q.when}</span>
                      </span>
                    </p>
                  </motion.li>
                ))}
              </ul>
              <motion.div className="mt-auto pt-3" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.25 } }}>
                <button
                  type="button"
                  onClick={() => onReadAll?.(p)}
                  className="press group/all flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl text-[13.5px] font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink"
                >
                  Read all <span className="nums">{p.count}</span>
                  <ArrowRight className="size-3.5 transition-transform duration-200 group-hover/all:translate-x-0.5" />
                </button>
              </motion.div>
            </motion.div>
          </AnimatePresence>
        </div>
        {region}
      </section>
    </Kit>
  )
}

/** The quote, with the words that make the point marked: a soft highlighter pulled across them, left to right. */
function Said({ text, says, color, delay }: { text: string; says: string; color: string; delay: number }) {
  const still = useStill()
  const at = text.toLowerCase().indexOf(says.toLowerCase())
  if (at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <motion.mark
        className="rounded-[4px] bg-transparent bg-no-repeat px-[3px] -mx-[3px] text-ink [box-decoration-break:clone] [-webkit-box-decoration-break:clone]"
        style={{ backgroundImage: `linear-gradient(${color}, ${color})`, backgroundPosition: '0 60%' }}
        initial={{ backgroundSize: still ? '100% 78%' : '0% 78%' }}
        animate={{ backgroundSize: '100% 78%', transition: { duration: still ? 0 : 0.55, ease, delay: still ? 0 : delay } }}
      >
        {text.slice(at, at + says.length)}
      </motion.mark>
      {text.slice(at + says.length)}
    </>
  )
}

function Stars({ value, small }: { value: number; small?: boolean }) {
  const s = small ? 'size-3' : 'size-4'
  /* Clip to the exact rating in pixels, counting the gaps, so 4.6 shows as four stars and most of a fifth. */
  const w = small ? 12 : 16, gap = 2, full = Math.floor(value)
  const shown = full * (w + gap) + (value - full) * w
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className="relative inline-flex">
      <span className="flex gap-0.5 text-ink/15">{[0, 1, 2, 3, 4].map((i) => <Star key={i} className={cn(s, 'fill-current')} strokeWidth={0} />)}</span>
      <span className="absolute inset-0 flex gap-0.5 overflow-hidden text-ink" style={{ clipPath: `inset(0 ${5 * w + 4 * gap - shown}px 0 0)` }}>
        {[0, 1, 2, 3, 4].map((i) => <Star key={i} className={cn(s, 'shrink-0 fill-current')} strokeWidth={0} />)}
      </span>
    </span>
  )
}

'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowRight, Check } from 'lucide-react'
import { motion, useInView } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Swap } from './ui/swap'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { useStill } from './lib/still'

type Props = {
  eyebrow: string
  title: string
  line: string
  /** Today, as YYYY-MM-DD. Pass it from the visitor's clock. */
  today: string
  /** How long the trial is, and the day of it when the reminder goes out. */
  days?: number
  remind?: number
  /** How many days ahead someone can choose to start. */
  ahead?: number
  note: string
  onStart: (date: string) => void
}

const add = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const parts = (iso: string) => { const d = new Date(`${iso}T12:00:00`); return { day: d.getDate(), dow: d.toLocaleDateString('en-US', { weekday: 'narrow' }), weekend: d.getDay() === 0 || d.getDay() === 6, month: d.toLocaleDateString('en-US', { month: 'short' }) } }
const say = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', opts)

/**
 * A last call to action that lets you choose when your free trial starts. Trials usually begin the moment you
 * sign up, even in the middle of a holiday, and run out before you've used them. Here you pick the day, the
 * trial lights up across the calendar, and you can see exactly when the reminder comes and when it ends.
 */
export function SectionStart({ eyebrow, title, line, today, days = 14, remind = 11, ahead = 7, note, onStart }: Props) {
  const id = useId()
  const grid = useRef<HTMLDivElement>(null)
  const still = useStill()
  const [announce, region] = useAnnouncer()
  const [start, setStart] = useState(0)
  const [peek, setPeek] = useState<number | null>(null)
  /* Each time the trial moves, a glint of light runs along it from the first day to the last. */
  const [sweep, setSweep] = useState(0)
  const [done, setDone] = useState(false)
  const seen = useInView(grid, { once: true, amount: 0.6 })
  useEffect(() => { if (seen) setSweep((n) => n || 1) }, [seen])
  const shown = peek ?? start
  const total = ahead + days
  const all = Array.from({ length: total }, (_, i) => add(today, i))
  const begin = all[start]
  const label = done
    ? (start === 0 ? 'You’re in. It starts today' : `You’re in. It starts ${say(begin, { weekday: 'short', month: 'short', day: 'numeric' })}`)
    : start === 0 ? 'Start today' : `Start on ${say(begin, { weekday: 'long', month: 'long', day: 'numeric' })}`

  const choose = (i: number, focus = false) => {
    setStart(i)
    setPeek(null)
    setSweep((n) => n + 1)
    setDone(false)
    announce(`Starts ${i === 0 ? 'today' : say(all[i])}. Reminder on ${say(all[i + remind - 1])}. Last free day ${say(all[i + days - 1])}.`)
    if (focus) (grid.current?.querySelector(`[data-day="${i}"]`) as HTMLElement | null)?.focus()
  }

  return (
    <Kit>
      <section aria-labelledby={`${id}-h`} className="bg-bg px-8 py-24 max-md:px-4 max-sm:px-3 max-sm:py-16">
        <Kit theme="dark">
          <div className="relative isolate mx-auto max-w-[1240px] overflow-hidden rounded-[40px] bg-[oklch(0.25_0.035_215)] px-16 pt-20 pb-16 text-ink max-lg:px-10 max-md:rounded-[32px] max-sm:rounded-[26px] max-sm:px-5 max-sm:pt-14 max-sm:pb-10 [--glow:oklch(0.84_0.1_188)] [--glow-soft:oklch(0.84_0.1_188/0.16)]">
            {/* Light under water: a pale pool where the trial is, and a deeper teal around it. */}
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_60%_at_50%_115%,oklch(0.42_0.07_195/0.9),transparent_70%),radial-gradient(50%_50%_at_10%_0%,oklch(0.33_0.05_230/0.8),transparent_70%),radial-gradient(40%_40%_at_95%_10%,oklch(0.36_0.05_175/0.5),transparent_70%)]" />
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-px bg-[linear-gradient(90deg,transparent,oklch(1_0_0/0.25),transparent)]" />

            <div className="mx-auto max-w-[760px] text-center">
              <p className="text-[15px] font-medium text-[var(--glow)]">{eyebrow}</p>
              <h2 id={`${id}-h`} className="mt-4 text-[clamp(36px,5vw,64px)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">{title}</h2>
              <p className="mx-auto mt-5 max-w-[52ch] text-[17px] leading-7 text-pretty text-ink-2">{line}</p>
            </div>

            <div className="mx-auto mt-14 max-w-[1080px] max-sm:mt-10">
              <div
                ref={grid}
                role="radiogroup"
                aria-label="Day your trial starts"
                onPointerLeave={() => setPeek(null)}
                className="grid grid-cols-[repeat(21,minmax(0,1fr))] gap-y-3 max-md:grid-cols-7"
              >
                {all.map((iso, i) => {
                  const p = parts(iso)
                  const pick = i <= ahead
                  const inside = i >= shown && i < shown + days
                  const first = i === shown, last = i === shown + days - 1
                  const reminder = i === shown + remind - 1
                  const col = i % 7
                  /* The light runs out from the start day, one day after another. */
                  const wait = still || !inside ? 0 : (i - shown) * 22
                  return (
                    <div key={iso} className="relative flex flex-col items-center">
                      <span aria-hidden className={cn('mb-2 text-[12px] font-medium', p.weekend ? 'text-ink-3' : 'text-ink-2', i >= 7 && p.day !== 1 && 'max-md:hidden')}>{p.day === 1 || i === 0 ? p.month : p.dow}</span>
                      <span className="relative flex h-14 w-full items-center justify-center max-sm:h-12">
                        {/* A piece of the band. Rounded where the trial starts and ends, and where a row wraps. */}
                        <span
                          aria-hidden
                          style={{ transitionDelay: `${wait}ms` }}
                          className={cn(
                            'absolute inset-y-1 inset-x-0 bg-[var(--glow-soft)] shadow-[inset_0_1px_0_oklch(1_0_0/0.12)] transition-[opacity,transform] duration-300 ease-[var(--ease-out)]',
                            (first || col === 0) && 'left-1 rounded-l-2xl',
                            (last || col === 6) && 'max-md:right-1 max-md:rounded-r-2xl',
                            last && 'right-1 rounded-r-2xl',
                            inside ? 'scale-y-100 opacity-100' : 'scale-y-50 opacity-0',
                            col === 0 && 'md:left-0 md:rounded-l-none',
                            first && 'md:left-1 md:rounded-l-2xl',
                          )}
                        >
                          {sweep > 0 && !still && inside && peek === null && (
                            <motion.span
                              key={`${sweep}-${start}`}
                              className="absolute inset-0 rounded-[inherit] bg-[oklch(0.9_0.09_188/0.3)]"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: [0, 1, 0] }}
                              transition={{ duration: 0.9, ease: 'easeInOut', times: [0, 0.35, 1], delay: 0.1 + (i - start) * 0.03 }}
                            />
                          )}
                        </span>
                        <button
                          type="button"
                          role="radio"
                          data-day={i}
                          aria-checked={i === start}
                          aria-disabled={!pick || undefined}
                          aria-label={`${i === 0 ? 'Today, ' : ''}${say(iso)}`}
                          tabIndex={pick ? (i === start ? 0 : -1) : -1}
                          onPointerEnter={(e) => { if (pick && e.pointerType === 'mouse') setPeek(i) }}
                          onClick={() => pick && choose(i)}
                          onKeyDown={(e) => {
                            const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
                            const to = e.key === 'Home' ? 0 : e.key === 'End' ? ahead : by ? Math.min(ahead, Math.max(0, start + by)) : null
                            if (to === null) return
                            e.preventDefault()
                            choose(to, true)
                          }}
                          className={cn(
                            'press relative grid size-11 place-items-center rounded-full text-[17px] font-semibold transition-[background-color,color,box-shadow] duration-200 max-lg:size-10 max-lg:text-[15px] max-sm:size-9',
                            !pick && 'cursor-default',
                            first ? 'bg-[var(--glow)] text-[oklch(0.22_0.04_210)] shadow-[0_0_0_4px_oklch(0.84_0.1_188/0.18),0_8px_24px_-6px_oklch(0.84_0.1_188/0.6)]' : last ? 'text-ink shadow-[inset_0_0_0_1.5px_var(--glow)]' : inside ? 'text-ink' : pick ? 'text-ink-2 hover:bg-hover hover:text-ink' : 'text-ink-3',
                          )}
                        >
                          <span className="nums">{p.day}</span>
                          {reminder && <span aria-hidden className="absolute bottom-1 size-1 rounded-full bg-[var(--glow)]" />}
                        </button>
                      </span>
                    </div>
                  )
                })}
              </div>

              <dl className="mt-8 grid grid-cols-3 gap-6 border-t border-line pt-6 max-sm:grid-cols-1 max-sm:gap-3">
                {[
                  ['Starts', shown === 0 ? 'Today' : say(all[shown], { weekday: 'short', month: 'short', day: 'numeric' }), 'first'],
                  ['We email you', say(all[shown + remind - 1], { weekday: 'short', month: 'short', day: 'numeric' }), 'remind'],
                  ['Last free day', say(all[shown + days - 1], { weekday: 'short', month: 'short', day: 'numeric' }), 'last'],
                ].map(([k, v, mark]) => (
                  <div key={k} className="flex items-center gap-3 max-sm:justify-between">
                    <dt className="flex items-center gap-2.5 text-[14px] text-ink-2">
                      <span aria-hidden className={cn('grid size-4 place-items-center rounded-full', mark === 'first' ? 'bg-[var(--glow)]' : mark === 'last' ? 'shadow-[inset_0_0_0_1.5px_var(--glow)]' : '')}>{mark === 'remind' && <span className="size-1.5 rounded-full bg-[var(--glow)]" />}</span>
                      {k}
                    </dt>
                    <dd className="nums text-[15px] font-semibold"><Swap id={v}>{v}</Swap></dd>
                  </div>
                ))}
              </dl>

              <div className="mt-10 flex items-center justify-center gap-5 max-sm:mt-8 max-sm:flex-col max-sm:gap-3">
                <button type="button" onClick={() => { if (done) return; onStart(begin); setDone(true); announce(`You’re in. Your trial starts ${start === 0 ? 'today' : say(begin)}.`) }} className="press group inline-flex h-13 min-w-[360px] items-center justify-center gap-2.5 rounded-2xl bg-[var(--glow)] px-6 text-[16px] font-semibold text-[oklch(0.2_0.04_210)] shadow-[0_10px_30px_-10px_oklch(0.84_0.1_188/0.7)] transition-[background-color,box-shadow] hover:bg-[oklch(0.88_0.09_188)] max-sm:w-full max-sm:min-w-0">
                  <Swap id={label} align="center">{label}</Swap>
                  {done ? <Check aria-hidden className="size-4" strokeWidth={2.5} /> : <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={2.5} />}
                </button>
                <p className="text-[14px] text-ink-2">{note}</p>
              </div>
            </div>
            {region}
          </div>
        </Kit>
      </section>
    </Kit>
  )
}

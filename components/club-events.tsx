'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Hourglass } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useId, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { enter, exit } from './lib/motion'

export type ClubEvent = {
  id: string
  title: string
  /** "Sat" */
  day: string
  /** "14" */
  date: string
  /** "Jun" */
  month: string
  /** "10:00 · Old market gate" */
  where: string
  /** Everyone going, people you know first. */
  going: string[]
  spots: number
  /** How many already wait for a spot when it's full. */
  waiting?: number
}
type Props = {
  group: string
  you: string
  /** Names the person reading knows. They are named; everyone else is counted. */
  known: string[]
  events: ClubEvent[]
  onChange?: (id: string, state: 'going' | 'waiting' | null) => void
}

/* Your face travels from the button into the crowd. Slower than a tap needs, so you see where you went. */
const fly = { type: 'spring', visualDuration: 0.5, bounce: 0.12 } as const
const nth = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`
const list = (w: string[]) => (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w.at(-1)}`)

/**
 * A local group's events, each with the faces of who's going and the names of the ones you know. Say you're going
 * and your own face lifts out of the button and joins the crowd, and the spots left roll down by one. What the usual
 * lists leave out: a full event isn't a dead end, it tells you where you'd be in line, and the date of anything
 * you're going to quietly turns green, so the list doubles as your plan.
 */
export function ClubEvents({ group, you, known, events, onChange }: Props) {
  const [mine, setMine] = useState<Record<string, 'going' | 'waiting'>>({})
  const [say, region] = useAnnouncer()
  const id = useId()
  const plans = Object.values(mine).filter((s) => s === 'going').length

  const toggle = (e: ClubEvent) => {
    const now = mine[e.id]
    const full = e.going.length >= e.spots
    const next = now ? null : full ? 'waiting' : 'going'
    setMine((m) => { const n = { ...m }; if (next) n[e.id] = next; else delete n[e.id]; return n })
    say(next === 'going' ? `You’re going to ${e.title}, ${e.day} ${e.date} ${e.month}` : next === 'waiting' ? `You’re ${nth((e.waiting ?? 0) + 1)} in line for ${e.title}. We’ll tell you if a spot opens` : `You’re no longer down for ${e.title}`)
    onChange?.(e.id, next)
  }

  return (
    <Kit>
      <section aria-labelledby={`${id}-h`} className="w-full max-w-[660px] rounded-[24px] bg-surface p-2 shadow-1">
        <header className="flex items-end justify-between gap-4 px-4 pt-4 pb-4 sm:px-5 sm:pt-5">
          <div className="min-w-0">
            <p className="text-[13px] text-ink-3">{group}</p>
            <h2 id={`${id}-h`} className="mt-1 text-[clamp(22px,3.4vw,26px)] leading-[1.15] font-semibold tracking-[-0.022em]">Coming up</h2>
          </div>
          <p className="shrink-0 pb-0.5 text-[13px] text-ink-3">
            <Swap id={String(plans)} align="end">{plans ? <span className="nums text-ink-2">You’re going to {plans} of {events.length}</span> : <span>{events.length} events</span>}</Swap>
          </p>
        </header>

        <LayoutGroup>
          <ul className="flex flex-col gap-1.5">
            {events.map((e) => {
              const state = mine[e.id]
              const going = state === 'going' ? [you, ...e.going] : e.going
              const full = e.going.length >= e.spots
              const left = e.spots - going.length
              const names = going.filter((n) => n === you || known.includes(n)).map((n) => (n === you ? 'you' : n.split(' ')[0]))
              const others = going.length - names.length
              const said = names.length ? list([...names, ...(others ? [`${others} other${others === 1 ? '' : 's'}`] : [])]) : `${others} going`
              const who = said[0].toUpperCase() + said.slice(1)
              const face = `${id}-${e.id}-you`
              return (
                <li key={e.id} className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-[18px] bg-sunken p-3 shadow-[inset_0_0_0_1px_var(--line)] sm:grid-cols-[56px_minmax(0,1fr)_auto] sm:items-center sm:p-3.5">
                  {/* A page off a desk calendar. It turns green for the ones you're going to. */}
                  <div
                    aria-hidden
                    className={cn(
                      'row-span-2 flex h-[62px] flex-col items-center justify-center self-start rounded-[13px] transition-[background-color,box-shadow,color] duration-300 sm:row-span-1 sm:self-center',
                      state === 'going' ? 'bg-ok text-surface shadow-[0_6px_14px_-6px_color-mix(in_oklab,var(--ok),transparent_30%)]' : 'bg-surface shadow-1',
                    )}
                  >
                    <span className={cn('text-[11px] leading-none font-semibold tracking-[0.06em] uppercase transition-colors duration-300', state === 'going' ? 'text-surface/80' : 'text-bad')}>{e.month}</span>
                    <span className="nums mt-1 text-[24px] leading-none font-semibold tracking-[-0.03em]">{e.date}</span>
                    <span className={cn('mt-1 text-[11px] leading-none transition-colors duration-300', state === 'going' ? 'text-surface/80' : 'text-ink-3')}>{e.day}</span>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-[15px] leading-[21px] font-semibold tracking-[-0.005em] text-pretty">{e.title}</h3>
                    <p className="mt-0.5 truncate text-[13px] text-ink-2">{e.where}</p>
                    <div className="mt-2.5 flex min-w-0 items-center gap-2.5">
                      <div className="flex shrink-0 items-center -space-x-[3px]" aria-hidden>
                        <AnimatePresence initial={false}>
                          {state === 'going' && (
                            <motion.span key="you" layoutId={face} transition={fly} className="relative z-10 rounded-full shadow-[0_0_0_2px_var(--sunken)]">
                              <Avatar name={you} size={24} />
                            </motion.span>
                          )}
                        </AnimatePresence>
                        {e.going.slice(0, state === 'going' ? 3 : 4).map((n) => (
                          <motion.span key={n} layout="position" transition={fly} className="rounded-full shadow-[0_0_0_2px_var(--sunken)]">
                            <Avatar name={n} size={24} />
                          </motion.span>
                        ))}
                      </div>
                      <p className="min-w-0 text-[13px] leading-[18px] text-pretty text-ink-2">{who}</p>
                    </div>
                  </div>

                  <div className="col-start-2 flex items-center justify-between gap-3 sm:col-start-3 sm:flex-col sm:items-end sm:justify-center sm:gap-1.5">
                    <button
                      type="button"
                      aria-pressed={!!state}
                      aria-label={state === 'going' ? `Going to ${e.title}. Press to cancel` : state === 'waiting' ? `In line for ${e.title}. Press to leave the line` : full ? `Join the line for ${e.title}` : `Go to ${e.title}`}
                      onClick={() => toggle(e)}
                      className={cn(
                        'press group/go inline-flex h-9 shrink-0 items-center gap-2 rounded-full pr-3.5 text-[13.5px] font-medium transition-[background-color,color,box-shadow] duration-200',
                        state ? 'pl-3' : 'pl-1.5',
                        state === 'going' ? 'bg-ok-soft text-ok hover:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--ok),transparent_60%)]'
                          : state === 'waiting' ? 'bg-surface text-ink shadow-1'
                          : full ? 'text-ink-2 shadow-[inset_0_0_0_1px_var(--line-2)] hover:bg-hover hover:text-ink' : 'bg-surface text-ink shadow-1 hover:bg-[color-mix(in_oklab,var(--surface),var(--ink)_4%)]',
                      )}
                    >
                      {!state && (
                        <motion.span layoutId={face} transition={fly} className="relative z-10 rounded-full">
                          <Avatar name={you} size={24} />
                        </motion.span>
                      )}
                      {state === 'going' && <Check className="size-4" strokeWidth={2.5} />}
                      {state === 'waiting' && <Hourglass className="size-3.5 text-ink-2" strokeWidth={2.25} />}
                      <Swap id={state ?? (full ? 'full' : 'go')}>
                        <span className="whitespace-nowrap">{state === 'going' ? 'Going' : state === 'waiting' ? 'In line' : full ? 'Join the line' : 'I’m going'}</span>
                      </Swap>
                    </button>
                    <p className="nums min-h-5 text-right text-[12.5px] whitespace-nowrap text-ink-3">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span key={state === 'waiting' ? 'w' : full ? 'f' : 'l'} className="inline-block" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.05 } }} exit={{ opacity: 0, transition: exit }}>
                          {state === 'waiting' ? <span className="text-ink-2">You’re {nth((e.waiting ?? 0) + 1)} in line</span>
                            : full ? <>Full · {e.waiting ?? 0} in line</>
                            : <><RollingNumber value={String(left)} /> {left === 1 ? 'spot' : 'spots'} left</>}
                        </motion.span>
                      </AnimatePresence>
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        </LayoutGroup>
        {region}
      </section>
    </Kit>
  )
}

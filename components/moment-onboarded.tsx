'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, ChevronRight, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { enter, exit } from './lib/motion'
import { useStill } from './lib/still'

export type SetupStep = { label: string; done: string }
export type NextStep = { icon: LucideIcon; title: string; note: string; onSelect?: () => void }
type Props = {
  workspace: string
  /** Steps already finished, in order. */
  steps: SetupStep[]
  /** The one step left. */
  last: { label: string; note: string; action: string; people: string[] }
  /** The first is the one we suggest; keep it to three. */
  next: NextStep[]
}

const R = 52, C = 2 * Math.PI * R

/**
 * The end of setup, and what to do with it. Each step is a quarter of a ring; finishing the last one closes it,
 * the gaps between the parts melt shut and one bead of light runs round it once. Then the checklist steps aside for
 * three next things, with the one we'd pick first. Most onboarding ends on a confetti screen and a dashboard; this
 * ends on a single clear first move.
 */
export function MomentOnboarded({ workspace, steps, last, next }: Props) {
  const [done, setDone] = useState(false)
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()
  const first = useRef<HTMLButtonElement>(null)
  const total = steps.length + 1
  const finished = done ? total : steps.length

  const finish = (byPointer: boolean) => {
    setDone(true)
    say(`${last.label}: done. ${workspace} is ready. Next: ${next[0].title}.`)
    setTimeout(() => first.current?.focus({ focusVisible: !byPointer } as FocusOptions), still ? 0 : 1300)
  }

  return (
    <Kit>
      <section aria-labelledby={`${id}-t`} className="w-full max-w-[440px] rounded-[28px] bg-surface p-2.5 shadow-1">
        <div className="flex flex-col items-center px-6 pt-7 pb-5 text-center">
          <Ring parts={total} filled={finished} closed={done} still={still} />
          <h2 id={`${id}-t`} className="mt-5 text-[24px] leading-[1.15] font-semibold tracking-[-0.025em]">
            <Swap id={done ? 'd' : 'n'} align="center"><span>{done ? `${workspace} is ready` : 'One step left'}</span></Swap>
          </h2>
          <p className="mt-1.5 text-[14px] leading-5 text-ink-2">
            <Swap id={done ? 'd' : 'n'} align="center"><span>{done ? 'Here’s where most teams start.' : `${steps.length} of ${total} done. This one takes a minute.`}</span></Swap>
          </p>
        </div>

        <div className="relative h-[262px]">
          <AnimatePresence initial={false}>
            {!done ? (
              <motion.div key="steps" className="absolute inset-0 flex flex-col gap-1" exit={{ opacity: 0, y: -6, transition: exit }}>
                <ul className="flex flex-col px-2">
                  {steps.map((s) => (
                    <li key={s.label} className="flex h-9 items-center gap-3 px-2 text-[13.5px]">
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-ok-soft text-ok"><Check className="size-3" strokeWidth={3} /></span>
                      <span className="min-w-0 flex-1 truncate text-ink-2">{s.label}</span>
                      <span className="truncate text-[12.5px] text-ink-3">{s.done}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-1 flex flex-col gap-3 rounded-[20px] bg-raised p-4 shadow-2">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full shadow-[inset_0_0_0_1.5px_var(--line-2)]" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-medium">{last.label}</p>
                      <p className="mt-0.5 text-[13px] leading-5 text-ink-2">{last.note}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 pl-8">
                    <span className="flex -space-x-1">{last.people.map((p) => <Avatar key={p} name={p} size={26} className="shadow-[0_0_0_2px_var(--raised)]" />)}</span>
                    <button type="button" onClick={(e) => finish(e.detail > 0)} className="press ml-auto inline-flex h-9 items-center rounded-xl bg-ink px-4 text-[13.5px] font-medium text-surface hover:bg-ink/88">{last.action}</button>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.ul
                key="next"
                className="absolute inset-0 flex flex-col gap-1"
                initial="hide"
                animate="show"
                variants={{ show: { transition: { staggerChildren: still ? 0 : 0.07, delayChildren: still ? 0 : 0.9 } } }}
              >
                {next.map((n, i) => (
                  <motion.li key={n.title} variants={{ hide: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { ...enter, duration: 0.36 } } }}>
                    <button
                      ref={i === 0 ? first : undefined}
                      type="button"
                      onClick={n.onSelect}
                      className={cn(
                        'press group/n flex w-full items-center gap-3.5 rounded-[18px] px-4 text-left transition-[background-color,box-shadow] duration-150',
                        i === 0 ? 'h-[84px] bg-raised shadow-2 hover:shadow-3' : 'h-[72px] hover:bg-hover',
                      )}
                    >
                      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', i === 0 ? 'mob-tile text-[oklch(0.32_0.06_190)]' : 'bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]')}>
                        <n.icon className="size-[18px]" strokeWidth={1.9} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium">{n.title}</span>
                        <span className="mt-0.5 block truncate text-[13px] text-ink-2">{n.note}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-ink-3 transition-transform duration-150 group-hover/n:translate-x-0.5" strokeWidth={2} />
                    </button>
                  </motion.li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
        <style>{`.mob-tile{background:radial-gradient(circle at 30% 25%,oklch(0.97 0.03 180),oklch(0.86 0.07 185) 70%);box-shadow:inset 0 0 0 1px oklch(0.5 0.06 190/0.15),inset 0 -2px 4px oklch(0.4 0.06 190/0.12)}`}</style>
        {region}
      </section>
    </Kit>
  )
}

/**
 * The ring: one part per step, with gaps while it's unfinished. Closing it shrinks the gaps to nothing, so the parts
 * become one ring, and a bead of light runs round once. Color is a pale aquamarine, deeper where the light falls.
 */
function Ring({ parts, filled, closed, still }: { parts: number; filled: number; closed: boolean; still: boolean }) {
  const gap = closed ? 0 : 3.2 // in degrees of the circle
  const seg = 360 / parts
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <div className="relative size-[128px]" role="img" aria-label={`${filled} of ${parts} steps done`}>
      <svg viewBox="0 0 128 128" className="size-full -rotate-90 overflow-visible">
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="oklch(0.86 0.08 180)" />
            <stop offset="1" stopColor="oklch(0.62 0.1 195)" />
          </linearGradient>
                  </defs>
        <circle cx="64" cy="64" r={R} fill="none" stroke="var(--sunken)" strokeWidth="12" />
        <circle cx="64" cy="64" r={R} fill="none" stroke="var(--line)" strokeWidth="12" />
        {Array.from({ length: parts }, (_, i) => {
          const on = i < filled
          const len = ((seg - gap) / 360) * C
          return (
            <motion.circle
              key={i}
              cx="64" cy="64" r={R}
              fill="none"
              stroke={`url(#${id}g)`}
              strokeWidth="12"
              strokeLinecap={closed ? 'butt' : 'round'}
              initial={false}
              animate={{ strokeDasharray: `${on ? len : 0.001} ${C}`, strokeDashoffset: -(((i * seg + gap / 2) / 360) * C) }}
              transition={still ? { duration: 0 } : { duration: on && i === filled - 1 && closed ? 0.55 : 0.5, delay: closed ? (i === parts - 1 ? 0 : 0.5) : 0, ease: [0.32, 0.72, 0, 1] }}
            />
          )
        })}
        {/* Once closed, one whole ring sits over the parts so no seam shows where they met. */}
        {closed && <motion.circle cx="64" cy="64" r={R} fill="none" stroke={`url(#${id}g)`} strokeWidth="12" initial={{ opacity: still ? 1 : 0 }} animate={{ opacity: 1, transition: { duration: 0.2, delay: still ? 0 : 0.5 } }} />}
        {/* The bead of light that runs round once when the ring closes: a short bright dash traveling the ring. */}
        {closed && !still && (
          <motion.circle
            cx="64" cy="64" r={R}
            fill="none"
            stroke="white"
            strokeWidth="9"
            strokeLinecap="round"
            style={{ filter: 'blur(2.5px)' }}
            strokeDasharray={`16 ${C}`}
            initial={{ strokeDashoffset: 0, opacity: 0 }}
            animate={{ strokeDashoffset: -C + 16, opacity: [0, 0.95, 0.95, 0] }}
            transition={{ duration: 1.15, delay: 0.6, ease: [0.45, 0, 0.25, 1], opacity: { duration: 1.15, delay: 0.6, times: [0, 0.12, 0.8, 1] } }}
          />
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <Swap id={closed ? 'c' : 'n'} align="center">
          {closed
            ? <motion.span initial={still ? false : { scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1, transition: { type: 'spring', visualDuration: 0.4, bounce: 0.2, delay: still ? 0 : 0.6 } }} className="grid size-12 place-items-center rounded-full bg-[oklch(0.62_0.1_195)] text-white shadow-[0_6px_16px_-6px_oklch(0.5_0.1_195/0.6)]"><Check className="size-6" strokeWidth={2.75} /></motion.span>
            : <span className="nums text-[26px] font-semibold tracking-[-0.03em]">{filled}<span className="text-ink-3">/{parts}</span></span>}
        </Swap>
      </div>
    </div>
  )
}

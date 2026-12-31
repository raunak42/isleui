'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Moon } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useId, useRef, useState, type ComponentType } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { enter, exit, move } from './lib/motion'

export type Level = 'off' | 'quiet' | 'alert'
export type Kind = {
  id: string
  label: string
  /** A real example of this kind, as it would land on the lock screen. */
  sample: { title: string; body: string; when: string }
  level: Level
}
type Props = {
  app: string
  icon: ComponentType<{ className?: string; strokeWidth?: number }>
  kinds: Kind[]
  /** What the lock screen clock shows. */
  time: string
  date: string
  onChange?: (id: string, level: Level) => void
}

const LEVELS: { id: Level; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'quiet', label: 'Quiet' },
  { id: 'alert', label: 'Alert' },
]
const say = { off: 'won’t be sent', quiet: 'arrives quietly, without a sound', alert: 'lights the screen and makes a sound' }

/**
 * Notification settings with the lock screen beside them, so each choice shows a real example of what you would get.
 * Turn a kind to Alert and its sample drops onto the screen; Quiet tucks it into the pile that arrives without a sound;
 * Off lifts it away. The usual list of switches makes you imagine the result. Here the screen fills up or calms down
 * as you go, which is the thing you were actually deciding.
 */
export function PingPrefs({ app, icon: Icon, kinds: start, time, date, onChange }: Props) {
  const [kinds, setKinds] = useState(start)
  const [lit, setLit] = useState<string | null>(null)
  const id = useId()
  const [tell, region] = useAnnouncer()
  const radios = useRef<Record<string, HTMLButtonElement | null>>({})

  const pick = (k: Kind, level: Level, focus = false) => {
    if (focus) radios.current[`${k.id}-${level}`]?.focus()
    if (level === k.level) return
    setKinds((all) => all.map((x) => (x.id === k.id ? { ...x, level } : x)))
    setLit(level === 'off' ? null : k.id)
    tell(`${k.label}: ${say[level]}`)
    onChange?.(k.id, level)
  }

  const alerts = kinds.filter((k) => k.level === 'alert')
  const quiet = kinds.filter((k) => k.level === 'quiet')

  return (
    <Kit>
      <section aria-labelledby={`${id}-t`} className="grid w-full max-w-[900px] grid-cols-1 gap-2 rounded-[28px] bg-surface p-2.5 shadow-1 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-4">
        {/* The lock screen. Decorative for screen readers: the live region says the same thing in words. */}
        <div
          aria-hidden
          className={cn(
            'relative isolate min-h-[460px] overflow-hidden rounded-[22px] px-4 pt-10 pb-6 sm:min-h-[560px]',
            '[--w1:light-dark(#cdeae2,#18403c)] [--w2:light-dark(#f4ddd6,#4a2c36)] [--w3:light-dark(#e1ebf6,#1d2d4a)]',
          )}
          style={{ background: 'radial-gradient(120% 70% at 15% 0%, var(--w3), transparent 60%), radial-gradient(90% 60% at 100% 100%, var(--w2), transparent 65%), linear-gradient(170deg, var(--w1), var(--w3) 55%, var(--w2))' }}
        >
          <div className="text-center">
            <p className="text-[13px] font-medium text-ink-2">{date}</p>
            <p className="mt-0.5 text-[64px] leading-[1] font-semibold tracking-[-0.045em] text-ink/85 nums">{time}</p>
          </div>

          <LayoutGroup>
            <div className="relative mx-auto mt-8 flex max-w-[320px] flex-col gap-2">
              <AnimatePresence initial={false} mode="popLayout">
                {alerts.map((k) => (
                  <motion.div
                    key={k.id}
                    layout="position"
                    initial={{ opacity: 0, y: -18, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1, transition: { ...move, opacity: enter } }}
                    exit={{ opacity: 0, scale: 0.96, transition: exit }}
                    transition={move}
                  >
                    <Card k={k} app={app} Icon={Icon} lit={lit === k.id} />
                  </motion.div>
                ))}
                {quiet.length > 0 && (
                  <motion.div key="quiet" layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }} transition={move} className="mt-3">
                    <p className="px-1 pb-1.5 text-[11.5px] font-medium text-ink-2">Delivered quietly</p>
                    <div className="relative">
                      {/* The pile: the newest on top, the rest peeking out underneath. */}
                      <Card k={quiet[0]} app={app} Icon={Icon} lit={quiet.some((q) => q.id === lit)} small count={quiet.length} />
                      {quiet.length > 1 && <div className="mx-3 -mt-2 h-3 rounded-b-[14px] bg-[color-mix(in_oklab,var(--surface)_52%,transparent)] shadow-[0_1px_2px_oklch(0_0_0/0.06)] backdrop-blur-xl" />}
                      {quiet.length > 2 && <div className="mx-6 -mt-1.5 h-2.5 rounded-b-[12px] bg-[color-mix(in_oklab,var(--surface)_38%,transparent)] backdrop-blur-xl" />}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              {alerts.length + quiet.length === 0 && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.1 } }} className="mt-6 text-center text-[13px] text-ink-2">Nothing from {app}. Just the clock.</motion.p>
              )}
            </div>
          </LayoutGroup>
        </div>

        <div className="flex min-w-0 flex-col px-3 pt-3 pb-4 sm:px-5 md:py-7 md:pr-5 md:pl-1">
          <h2 id={`${id}-t`} className="text-[22px] leading-7 font-semibold tracking-[-0.02em]">Notifications</h2>
          <p className="mt-1 text-[14px] text-ink-2 text-pretty">Choose how loud each kind is. The screen shows what you’d get.</p>
          <ul className="mt-5 divide-y divide-line">
            {kinds.map((k) => (
              <li
                key={k.id}
                className="flex flex-col items-stretch gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                onPointerEnter={() => k.level !== 'off' && setLit(k.id)}
                onPointerLeave={() => setLit((l) => (l === k.id ? null : l))}
                onFocus={() => k.level !== 'off' && setLit(k.id)}
                onBlur={() => setLit((l) => (l === k.id ? null : l))}
              >
                <span id={`${id}-${k.id}`} className="min-w-0 text-[14px]">{k.label}</span>
                <div role="radiogroup" aria-labelledby={`${id}-${k.id}`} className="relative grid w-full shrink-0 grid-cols-3 rounded-[10px] sm:w-auto bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--line)]">
                  {LEVELS.map((l, i) => {
                    const on = k.level === l.id
                    return (
                      <button
                        key={l.id}
                        ref={(el) => { radios.current[`${k.id}-${l.id}`] = el }}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        tabIndex={on ? 0 : -1}
                        onClick={() => pick(k, l.id)}
                        onKeyDown={(e) => {
                          const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
                          if (!by) return
                          e.preventDefault()
                          pick(k, LEVELS[(i + by + 3) % 3].id, true)
                        }}
                        className={cn('relative h-8 w-full rounded-[8px] sm:h-7 sm:w-[60px] text-[12.5px] font-medium transition-colors duration-150', on ? 'text-ink' : 'text-ink-3 hover:text-ink')}
                      >
                        {on && <motion.span layoutId={`${id}-${k.id}-pill`} transition={move} className="absolute inset-0 rounded-[8px] bg-raised shadow-1" />}
                        <span className="relative z-[1]">{l.label}</span>
                      </button>
                    )
                  })}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-auto flex items-center gap-2 pt-6 text-[13px] text-ink-3"><Moon className="size-3.5" strokeWidth={2} />Alerts stay silent during your quiet hours.</p>
        </div>
        {region}
      </section>
    </Kit>
  )
}

function Card({ k, app, Icon, lit, small, count }: { k: Kind; app: string; Icon: Props['icon']; lit: boolean; small?: boolean; count?: number }) {
  return (
    <div
      className={cn(
        'relative flex gap-2.5 rounded-[18px] bg-[color-mix(in_oklab,var(--surface)_70%,transparent)] p-3 shadow-[0_1px_2px_oklch(0_0_0/0.06),0_8px_24px_-12px_oklch(0_0_0/0.25)] backdrop-blur-xl transition-[box-shadow,scale] duration-300 ease-out',
        lit && 'scale-[1.025] shadow-[0_0_0_2px_color-mix(in_oklab,var(--ink)_70%,transparent),0_12px_28px_-12px_oklch(0_0_0/0.35)] motion-reduce:scale-100',
        small && 'opacity-90',
      )}
    >
      <span className={cn('grid shrink-0 place-items-center rounded-[9px] bg-ink text-surface', small ? 'size-7' : 'size-9')}>
        <Icon className={small ? 'size-3.5' : 'size-[18px]'} strokeWidth={2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[13px] font-semibold">{k.sample.title}</span>
          <span className="shrink-0 text-[11.5px] text-ink-2">{k.sample.when}</span>
        </span>
        <span className={cn('block text-[13px] leading-[18px] text-ink/80', small ? 'truncate' : 'line-clamp-2')}>{k.sample.body}</span>
        {count && count > 1 ? <span className="mt-0.5 block text-[11.5px] text-ink-2">{count - 1} more from {app}</span> : null}
      </span>
    </div>
  )
}

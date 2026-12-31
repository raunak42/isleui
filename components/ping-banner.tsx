'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, CloudOff } from 'lucide-react'
import { AnimatePresence, LayoutGroup, animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { enter, exit, fold, move } from './lib/motion'
import { useStill } from './lib/still'

type Props = {
  /** What is wrong, in one line. */
  title: string
  /** What it means for the person if they leave it. */
  detail: string
  /** The short form shown in the header while it waits. */
  short: string
  action: string
  /** How many things the action works through, for the progress line. */
  total: number
  noun: string
  /** Does the work. Call `tick(done)` as it goes; resolve when finished. */
  onAction: (tick: (done: number) => void) => Promise<void>
  /** The app the banner sits in: its header on the left, its page underneath. */
  header: ReactNode
  /** The page under the banner. Given whether the problem is still there, so the page can show it too. */
  children: (fixed: boolean) => ReactNode
}

type Phase = 'open' | 'docked' | 'running' | 'done' | 'gone'

/**
 * A banner for the one thing that matters today. It arrives once, gently, and pushes the page down rather than
 * covering it. The part others leave out is what "Later" does: instead of disappearing (and being forgotten), it
 * folds itself into a small pill in the header that stays until the problem is gone, and opens again with a click.
 * Acting on it fills the banner from the left as the work happens, then it lets go of its space on its own.
 */
export function PingBanner({ title, detail, short, action, total, noun, onAction, header, children }: Props) {
  const [phase, setPhase] = useState<Phase>('open')
  const [done, setDone] = useState(0)
  const fill = useMotionValue(0)
  const width = useTransform(fill, (f) => `${f * 100}%`)
  const id = useId()
  const [say, region] = useAnnouncer()
  const still = useStill()
  const actionRef = useRef<HTMLButtonElement>(null)
  const pillRef = useRef<HTMLButtonElement>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  useEffect(() => {
    if (phase !== 'done') return
    const t = setTimeout(() => setPhase('gone'), 2600)
    return () => clearTimeout(t)
  }, [phase])

  const later = () => {
    setPhase('docked')
    say(`Moved to the header: ${short}`)
    /* Focus follows the thing it was on, so a keyboard user isn't dropped at the top of the page. */
    requestAnimationFrame(() => pillRef.current?.focus())
  }
  const reopen = () => {
    setPhase('open')
    requestAnimationFrame(() => actionRef.current?.focus())
  }
  const run = async () => {
    setPhase('running')
    say(`Started. ${action}`)
    try {
      await onAction((n) => {
        if (!alive.current) return
        setDone(n)
        animate(fill, n / total, still ? { duration: 0 } : { duration: 0.5, ease: [0.32, 0.72, 0, 1] })
      })
      if (!alive.current) return
      animate(fill, 1, { duration: still ? 0 : 0.3 })
      setPhase('done')
      say(`All ${total} ${noun} are backed up`)
    } catch {
      if (!alive.current) return
      fill.set(0)
      setPhase('open')
      say('That stopped partway. Try again')
    }
  }

  const showBanner = phase === 'open' || phase === 'running' || phase === 'done'
  const ok = phase === 'done'

  return (
    <Kit>
      <div className="w-full max-w-[860px] overflow-hidden rounded-[24px] bg-surface shadow-2">
        <LayoutGroup id={id}>
          <header className="flex h-14 items-center gap-3 border-b border-line px-4 sm:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-3">{header}</div>
            <AnimatePresence initial={false}>
              {phase === 'docked' && (
                <motion.button
                  key="pill"
                  ref={pillRef}
                  type="button"
                  onClick={reopen}
                  aria-label={`${short}. Open`}
                  className="press relative flex h-8 shrink-0 items-center gap-2 rounded-full px-3 text-[12.5px] font-medium text-ink"
                  exit={{ opacity: 0, transition: exit }}
                >
                  <motion.span layoutId="ground" transition={move} className="absolute inset-0 rounded-full bg-live-soft shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--live-line)_35%,transparent)]" />
                  <motion.span className="relative size-1.5 rounded-full bg-live-line" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.18 } }} />
                  <motion.span className="relative max-w-[42vw] truncate" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.18 } }}>{short}</motion.span>
                </motion.button>
              )}
            </AnimatePresence>
          </header>

          <AnimatePresence initial={!still}>
            {showBanner && (
              <motion.div
                key="banner"
                initial={{ height: 0 }}
                animate={{ height: 'auto', transition: { ...fold, delay: phase === 'open' && done === 0 ? 0.35 : 0 } }}
                exit={{ height: 0, transition: fold }}
                className="overflow-hidden"
              >
                <div className="px-3 pt-3 sm:px-4 sm:pt-4">
                  <section
                    aria-labelledby={`${id}-t`}
                    aria-describedby={`${id}-d`}
                    className={cn('relative isolate overflow-hidden rounded-[16px] p-4 sm:p-5', 'text-ink')}
                  >
                    <motion.span layoutId="ground" transition={move} className={cn('absolute inset-0 -z-10 rounded-[16px] transition-colors duration-500', ok ? 'bg-ok-soft' : 'bg-live-soft')} />
                    {/* The work fills the banner like water, left to right. */}
                    <motion.span
                      aria-hidden
                      style={{ width, background: `linear-gradient(90deg, var(--tide) calc(100% - 32px), transparent)` }}
                      className={cn('absolute inset-y-0 left-0 -z-10', ok ? '[--tide:var(--ok-soft)]' : '[--tide:color-mix(in_oklab,var(--live)_42%,var(--live-soft))]')}
                    />

                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.12 } }} exit={{ opacity: 0, transition: exit }} className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-1 items-start gap-3.5">
                        <span className={cn('grid size-10 shrink-0 place-items-center rounded-full transition-colors duration-500', ok ? 'bg-ok text-surface' : 'bg-live text-live-ink')}>
                          <Swap id={ok ? 'ok' : 'off'} align="center">{ok ? <Check className="size-[18px]" strokeWidth={2.5} /> : <CloudOff className="size-[18px]" strokeWidth={2} />}</Swap>
                        </span>
                        <div className="min-w-0 pt-px">
                          <h2 id={`${id}-t`} className="text-[15px] leading-[22px] font-semibold text-pretty">
                            <Swap id={phase === 'running' ? 'run' : ok ? 'ok' : 'open'}>
                              {phase === 'running' ? `Backing up ${total} ${noun}` : ok ? `All ${total} ${noun} are backed up` : title}
                            </Swap>
                          </h2>
                          <p id={`${id}-d`} className={cn('mt-0.5 text-[13.5px] leading-5 text-pretty', 'text-ink-2')}>
                            {phase === 'running' ? (
                              <span className="inline-flex items-baseline gap-1"><RollingNumber value={String(done)} /> of {total} done. You can keep using the app.</span>
                            ) : ok ? 'Nothing is only on the phone any more.' : detail}
                          </p>
                        </div>
                      </div>
                      {phase === 'open' && (
                        <div className="flex shrink-0 flex-row-reverse justify-end gap-2 pl-[54px] sm:flex-row sm:pl-0">
                          <Button variant="ghost" onClick={later} className="text-ink hover:bg-[color-mix(in_oklab,var(--ink)_7%,transparent)]">Later</Button>
                          <Button ref={actionRef} variant="solid" onClick={() => void run()} >{action}</Button>
                        </div>
                      )}
                    </motion.div>
                  </section>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </LayoutGroup>

        <div className="p-3 sm:p-4">{children(phase === 'done' || phase === 'gone')}</div>
        {region}
      </div>
    </Kit>
  )
}

'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { Check } from 'lucide-react'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { enter } from './lib/motion'
import { useStill } from './lib/still'

export type SetupStep = {
  id: string
  title: string
  /** What finishing this step adds, said plainly: “Your own address”. Shown in the list and lit up in the preview. */
  gives: string
  /** The one thing to do. */
  content: ReactNode
  /** Label for the button that finishes it. */
  action?: string
  /** False keeps the button off until the step makes sense. */
  ready?: boolean
  /** Can be slow, like an import. The button waits with it. */
  onFinish?: () => void | Promise<void>
}

type Props = {
  title: string
  steps: SetupStep[]
  /** The thing being set up, drawn with <StepPart> around each piece a step adds. */
  preview: ReactNode
  /** Shown in place of the steps once all are done. */
  finished: ReactNode
  /** Steps already done when it opens, say when someone comes back to finish. */
  initialDone?: string[]
}

type Ctx = { done: Set<string>; lit: string | null; fresh: string | null; working: string | null; steps: SetupStep[] }
const Parts = createContext<Ctx>({ done: new Set(), lit: null, fresh: null, working: null, steps: [] })

export function NavStepper({ title, steps, preview, finished, initialDone = [] }: Props) {
  const [done, setDone] = useState<Set<string>>(() => new Set(initialDone))
  const [open, setOpen] = useState(() => steps.find((s) => !initialDone.includes(s.id))?.id ?? '')
  const [point, setPoint] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const [say, region] = useAnnouncer()
  const all = steps.every((s) => done.has(s.id))
  const count = steps.filter((s) => done.has(s.id)).length

  useEffect(() => {
    if (!fresh) return
    const t = setTimeout(() => setFresh(null), 1400)
    return () => clearTimeout(t)
  }, [fresh])

  const finish = async (s: SetupStep, i: number) => {
    setBusy(s.id)
    try {
      await s.onFinish?.()
    } finally {
      setBusy(null)
    }
    const next = new Set(done).add(s.id)
    setDone(next)
    setFresh(s.id)
    const after = steps.slice(i + 1).find((x) => !next.has(x.id)) ?? steps.find((x) => !next.has(x.id))
    setOpen(after?.id ?? '')
    say(after ? `${s.gives} added. Next: ${after.title}` : `${s.gives} added. All set`)
  }

  /* The preview lights what the step you're pointing at would add; with nothing pointed at, what the open step adds. */
  const lit = point ?? (all ? null : open)

  return (
    <Kit>
      <Parts.Provider value={{ done, lit, fresh, working: busy, steps }}>
        <div className="grid w-full max-w-[920px] gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] md:gap-8">
          <section aria-label={title} className="order-2 min-w-0 md:order-1">
            <div className="flex items-baseline justify-between gap-3 px-1">
              <h3 className="text-[20px] font-semibold tracking-[-0.015em]">{title}</h3>
              <span className="nums shrink-0 text-[13px] text-ink-3">
                {count} of {steps.length} done
              </span>
            </div>

            <AnimatePresence initial={false} mode="popLayout">
              {all ? (
                <motion.div key="done" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { ...enter, delay: 0.15 } }} className="mt-4">
                  {finished}
                </motion.div>
              ) : (
                <motion.ol key="steps" exit={{ opacity: 0, transition: { duration: 0.12 } }} className="mt-4 space-y-2" onPointerLeave={() => setPoint(null)}>
                  {steps.map((s, i) => {
                    const isDone = done.has(s.id)
                    const isOpen = open === s.id
                    const reachable = isDone || isOpen || steps.slice(0, i).every((x) => done.has(x.id))
                    return (
                      <li
                        key={s.id}
                        onPointerEnter={(e) => e.pointerType === 'mouse' && setPoint(s.id)}
                        className={cn(
                          'rounded-2xl transition-[background-color,box-shadow] duration-200',
                          isOpen ? 'bg-surface shadow-2' : 'hover:bg-hover',
                        )}
                      >
                        <button
                          type="button"
                          disabled={!reachable || isOpen}
                          aria-expanded={isOpen}
                          onClick={() => setOpen(s.id)}
                          onFocus={() => setPoint(s.id)}
                          onBlur={() => setPoint(null)}
                          className="flex w-full items-start gap-3 rounded-2xl px-4 py-3.5 text-left disabled:cursor-default"
                        >
                          <Mark n={i + 1} done={isDone} open={isOpen} />
                          <span className="min-w-0 flex-1">
                            <span className={cn('block font-medium', !reachable && 'text-ink-2')}>{s.title}</span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-ink-3">
                              <span className={cn('size-1.5 shrink-0 rounded-full transition-colors duration-200', isDone ? 'bg-[var(--ns-lit)]' : lit === s.id ? 'bg-[var(--ns-lit)]/60' : 'bg-line-2')} />
                              <span className="truncate">{isDone ? `Added: ${s.gives.toLowerCase()}` : `Adds ${s.gives.toLowerCase()}`}</span>
                            </span>
                          </span>
                          {isDone && !isOpen && <span className="shrink-0 pt-px text-[13px] text-ink-3">Edit</span>}
                        </button>
                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <Fold bleed>
                              <div className="px-4 pb-4 pl-[52px]">
                                {s.content}
                                <button
                                  type="button"
                                  disabled={s.ready === false || !!busy}
                                  onClick={() => void finish(s, i)}
                                  className="press mt-3 flex h-9 items-center gap-2 rounded-lg bg-ink px-3.5 text-[13px] font-medium text-surface hover:bg-ink/88 disabled:opacity-45"
                                >
                                  {busy && <span className="size-3 animate-spin rounded-full border-[1.5px] border-surface/40 border-t-surface motion-reduce:animate-none" aria-hidden />}
                                  {busy ? 'Working…' : (s.action ?? 'Continue')}
                                </button>
                              </div>
                            </Fold>
                          )}
                        </AnimatePresence>
                      </li>
                    )
                  })}
                </motion.ol>
              )}
            </AnimatePresence>
          </section>

          <div className="order-1 min-w-0 md:order-2" aria-label="Preview" role="region">
            {preview}
          </div>
        </div>
        {region}
      </Parts.Provider>
      <style>{css}</style>
    </Kit>
  )
}

function Mark({ n, done, open }: { n: number; done: boolean; open: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative mt-px grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold transition-[background-color,color,box-shadow] duration-200',
        done ? 'bg-[var(--ns-lit)] text-[var(--ns-on-lit)]' : open ? 'bg-ink text-surface' : 'text-ink-3 shadow-[inset_0_0_0_1.5px_var(--line-2)]',
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {done ? (
          <motion.span key="c" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1, transition: { type: 'spring', visualDuration: 0.3, bounce: 0 } }}>
            <Check className="size-3.5" strokeWidth={3} />
          </motion.span>
        ) : (
          <motion.span key="n" className="nums" exit={{ opacity: 0, transition: { duration: 0.08 } }}>
            {n}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

/**
 * One piece of the preview that a step adds. Before the step it's a quiet outline of
 * what's coming; when the step is pointed at it lights up; when it's done the real
 * thing develops in, with a pass of light across it.
 */
export function StepPart({ step, ghost, children, className }: { step: string; ghost?: ReactNode; children: ReactNode; className?: string }) {
  const { done, lit, fresh, working, steps } = useContext(Parts)
  const i = steps.findIndex((s) => s.id === step)
  const still = useStill()
  /* A slow step shows its result filling in while it runs, rather than after. */
  const isDone = done.has(step) || working === step
  const isLit = lit === step
  return (
    <div
      data-step-part={step}
      className={cn(
        'relative grid rounded-xl transition-[opacity,box-shadow] duration-300',
        isLit && !isDone && 'ns-lit',
        lit && !isLit && !isDone && 'opacity-60',
        className,
      )}
    >
      <AnimatePresence initial={false}>
        {isDone ? (
          <motion.div
            key="real"
            className="[grid-area:1/1]"
            initial={still ? { opacity: 0 } : { opacity: 0, filter: 'blur(6px)', scale: 0.985 }}
            animate={{ opacity: 1, filter: 'blur(0px)', scale: 1, transition: { duration: 0.55, ease: [0.32, 0.72, 0, 1] } }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
          >
            {children}
          </motion.div>
        ) : (
          <motion.div key="ghost" className="[grid-area:1/1]" exit={{ opacity: 0, transition: { duration: 0.25 } }}>
            {ghost ?? (
              /* Until it's done, the space says what will go here and which step puts it there. */
              <div className="flex h-full items-center justify-center gap-2 rounded-lg bg-[var(--ns-ghost)] px-3 text-[13px]">
                <span className={cn('nums grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold transition-colors duration-300', isLit ? 'bg-[var(--ns-lit)] text-[var(--ns-on-lit)]' : 'bg-surface text-ink-3 shadow-1')}>{i + 1}</span>
                <span className={cn('truncate transition-colors duration-300', isLit ? 'text-ink' : 'text-ink-3')}>{steps[i]?.gives}</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {fresh === step && !still && <span aria-hidden className="ns-sweep pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" />}
    </div>
  )
}

/** A soft bar standing in for text that isn't there yet. */
export function GhostBar({ w, h = 10, className }: { w: string; h?: number; className?: string }) {
  return <span aria-hidden className={cn('block rounded-full bg-[var(--ns-ghost)]', className)} style={{ width: w, height: h }} />
}

const css = `
.isle { --ns-lit: oklch(0.7 0.1 188); --ns-on-lit: oklch(0.99 0.01 190); --ns-ghost: oklch(0.2 0.01 200 / 0.07); --ns-glow: oklch(0.72 0.1 190 / 0.5); --ns-glow-bg: oklch(0.85 0.07 190 / 0.12); }
.isle[data-theme='dark'], [data-theme='dark'] .isle:not([data-theme='light']), .dark .isle:not([data-theme='light']) { --ns-lit: oklch(0.78 0.1 186); --ns-on-lit: oklch(0.22 0.04 200); --ns-ghost: oklch(1 0 0 / 0.08); --ns-glow: oklch(0.78 0.1 186 / 0.55); --ns-glow-bg: oklch(0.7 0.08 190 / 0.1); }
.isle .ns-lit { box-shadow: 0 0 0 1.5px var(--ns-glow), 0 0 24px -4px var(--ns-glow); }
.isle .ns-lit > div > div { background-color: var(--ns-glow-bg); }
.isle .ns-sweep::after { content: ''; position: absolute; inset: -20% auto -20% -60%; width: 50%; transform: skewX(-18deg);
  background: linear-gradient(90deg, transparent, oklch(1 0 0 / 0.55), transparent); animation: ns-sweep 1.1s cubic-bezier(0.32, 0.72, 0, 1) 0.15s both; }
.isle[data-theme='dark'] .ns-sweep::after, [data-theme='dark'] .isle:not([data-theme='light']) .ns-sweep::after, .dark .isle:not([data-theme='light']) .ns-sweep::after { background: linear-gradient(90deg, transparent, oklch(1 0 0 / 0.14), transparent); }
@keyframes ns-sweep { to { left: 130%; } }
`

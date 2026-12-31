'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { animate, motion, useMotionValue, type AnimationPlaybackControls } from 'motion/react'
import { RotateCw } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { ease, exit } from './lib/motion'
import { useStill } from './lib/still'

type Phase = 'idle' | 'busy' | 'done' | 'failed'
type Icon = ComponentType<{ className?: string; strokeWidth?: number }>

type Props = {
  /** What it does, e.g. "Publish". */
  label: string
  /** While it's working, e.g. "Publishing". */
  busy: string
  /** Once it worked, e.g. "Published". */
  done: string
  /** Shown on the button when it didn't work. It stays until pressed again, because it's true until then. */
  failed?: string
  /** Throw or reject to say it didn't work. */
  onAction: () => unknown
  variant?: 'solid' | 'soft' | 'ghost'
  size?: 'md' | 'lg'
  icon?: Icon
  /** Just the icon. `label` becomes its name for screen readers. It spins while busy and coasts to a stop, upright, when done. */
  iconOnly?: boolean
  className?: string
}

/* Quick answers never flash a spinner. Slow ones show it long enough to read. */
const SHOW_AFTER = 150
const AT_LEAST = 520
const DONE_FOR = 1700
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function BitButton({ label, busy, done, failed = 'Try again', onAction, variant = 'solid', size = 'md', icon: Lead, iconOnly, className }: Props) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [say, region] = useAnnouncer()
  const still = useStill()
  const working = useRef(false)
  const alive = useRef(true)
  const turn = useMotionValue(0)
  const spin = useRef<AnimationPlaybackControls | null>(null)

  /* Set on mount too: development mode mounts twice, and a stale "gone" would strand the button. */
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; spin.current?.stop() }
  }, [])
  useEffect(() => {
    if (phase !== 'done') return
    const t = setTimeout(() => setPhase('idle'), DONE_FOR)
    return () => clearTimeout(t)
  }, [phase])

  const run = async () => {
    if (working.current) return
    working.current = true
    let shownAt = 0
    const show = setTimeout(() => {
      shownAt = performance.now()
      setPhase('busy')
      if (iconOnly && !still) {
        spin.current?.stop()
        /* Repeats from wherever it is, a whole turn at a time, so there's never a seam. */
        spin.current = animate(turn, turn.get() + 360, { duration: 0.85, ease: 'linear', repeat: Infinity })
      }
    }, SHOW_AFTER)
    let ok = true
    try { await onAction() } catch { ok = false }
    clearTimeout(show)
    if (shownAt) {
      const left = AT_LEAST - (performance.now() - shownAt)
      if (left > 0) await wait(left)
    }
    if (iconOnly && shownAt && !still) {
      /* Lets the arrow run down from its own speed to the next upright stop, instead of snapping back. */
      spin.current?.stop()
      spin.current = animate(turn, 0, { type: 'inertia', velocity: 424, power: 0.6, timeConstant: 220, modifyTarget: (t) => Math.ceil(t / 360) * 360, restDelta: 0.5 })
      await spin.current
      turn.set(Math.round(turn.get() / 360) * 360)
    }
    if (!alive.current) return
    working.current = false
    setPhase(ok ? 'done' : 'failed')
    say(ok ? done : `${label} didn’t work. ${failed}`)
  }

  const layers: { key: Phase; text: string; mark: 'lead' | 'spin' | 'check' | 'none' }[] = [
    { key: 'idle', text: label, mark: Lead ? 'lead' : 'none' },
    { key: 'busy', text: busy, mark: 'spin' },
    { key: 'done', text: done, mark: 'check' },
    { key: 'failed', text: failed, mark: 'none' },
  ]
  const Glyph = Lead ?? RotateCw
  const current = layers.find((l) => l.key === phase)!

  return (
    <Kit>
      <button
        type="button"
        onClick={() => void run()}
        aria-disabled={phase === 'busy' || undefined}
        aria-busy={phase === 'busy' || undefined}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
        className={cn(
          'press inline-grid shrink-0 place-items-center font-medium whitespace-nowrap select-none [--press-to:0.96]',
          'transition-[transform,background-color,color,box-shadow] duration-150 ease-out',
          size === 'md' && (iconOnly ? 'size-9 rounded-[10px]' : 'h-9 rounded-[10px] px-4 text-[14px]'),
          size === 'lg' && (iconOnly ? 'size-11 rounded-xl' : 'h-11 rounded-xl px-5 text-[15px]'),
          phase === 'failed'
            ? 'bg-bad-soft text-bad hover:bg-[color-mix(in_oklab,var(--bad-soft),var(--bad)_8%)]'
            : variant === 'solid'
              ? 'bg-ink text-surface hover:bg-ink/88'
              : variant === 'soft'
                ? 'bg-raised text-ink shadow-1 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)]'
                : 'text-ink-2 hover:bg-hover hover:text-ink',
          phase === 'busy' && 'cursor-progress',
          className,
        )}
      >
        {iconOnly ? (
          <span aria-hidden className="grid place-items-center [grid-area:1/1]">
            <motion.span
              className="[grid-area:1/1]"
              style={{ rotate: turn }}
              animate={{ opacity: phase === 'done' || phase === 'failed' ? 0 : 1, scale: phase === 'done' ? 0.6 : 1 }}
              transition={{ duration: 0.18, ease }}
            >
              <Glyph className={size === 'lg' ? 'size-5' : 'size-[17px]'} strokeWidth={2} />
            </motion.span>
            <span className="[grid-area:1/1]">
              <Mark kind="check" on={phase === 'done'} still={still} tone={variant === 'solid' ? undefined : 'text-ok'} big={size === 'lg'} />
            </span>
            <motion.span className="[grid-area:1/1] text-[15px] leading-none font-semibold" animate={{ opacity: phase === 'failed' ? 1 : 0 }} transition={{ duration: 0.18, ease }}>!</motion.span>
          </span>
        ) : (
          layers.map((l) => {
            const on = l.key === phase
            return (
              /* Every label sits in the same cell all the time, so the button is always as wide as its longest one and never jumps. */
              <motion.span
                key={l.key}
                aria-hidden
                initial={false}
                className="inline-flex items-center gap-2 [grid-area:1/1]"
                animate={on ? { opacity: 1, y: still ? 0 : [5, 0], filter: 'blur(0px)' } : { opacity: 0, y: still ? 0 : -5, filter: still ? 'blur(0px)' : 'blur(2px)' }}
                transition={on ? { duration: 0.22, ease, delay: 0.04 } : exit}
              >
                {l.mark === 'lead' && Lead && <Lead className="-ml-0.5 size-4" strokeWidth={2} />}
                {l.mark === 'spin' && <Spinner />}
                {l.mark === 'check' && <Mark kind="check" on={on} still={still} tone={variant === 'solid' ? undefined : 'text-ok'} />}
                {l.text}
              </motion.span>
            )
          })
        )}
        {!iconOnly && <span className="sr-only">{current.text}</span>}
      </button>
      {region}
    </Kit>
  )
}

function Spinner() {
  return (
    <svg viewBox="0 0 16 16" className="-ml-0.5 size-4 motion-safe:animate-spin motion-safe:[animation-duration:0.8s]" aria-hidden>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.8" />
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="9.5 28.2" />
    </svg>
  )
}

/* The tick is drawn, not swapped in, starting a beat after the label so the eye lands on it. */
function Mark({ on, still, tone, big }: { kind: 'check'; on: boolean; still: boolean; tone?: string; big?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className={cn('-ml-0.5', big ? 'size-5' : 'size-4', tone)} aria-hidden>
      <motion.path
        d="M3.6 8.6 6.6 11.4 12.4 4.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={false}
        animate={{ pathLength: on ? 1 : still ? 1 : 0, opacity: on ? 1 : 0 }}
        transition={on ? { pathLength: { duration: still ? 0 : 0.32, ease, delay: 0.1 }, opacity: { duration: 0.05, delay: 0.1 } } : { duration: 0.12 }}
      />
    </svg>
  )
}

'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { snap } from './lib/motion'
import { useStill } from './lib/still'

type Props = {
  on: boolean
  /**
   * Return a promise to wait for the change to stick. While it's out, the knob holds a
   * small spinner. Reject with a reason and the switch slides back and says why.
   */
  onChange: (on: boolean) => unknown
  label: string
  hint?: string
  size?: 'md' | 'sm'
  /** Keep the label for screen readers only. */
  hideLabel?: boolean
  className?: string
}

const dims = { md: { w: 44, h: 26, k: 22, stretch: 5 }, sm: { w: 34, h: 20, k: 16, stretch: 4 } }
const PAD = 2

/**
 * A switch you can tap, flick or drag. The knob stretches toward where it's going the
 * moment you press, the color follows it across instead of flipping, and if saving
 * fails it goes back to the truth and tells you, instead of staying on and lying.
 */
export function BitToggle({ on, onChange, label, hint, size = 'md', hideLabel, className }: Props) {
  const d = dims[size]
  const travel = d.w - d.k - PAD * 2
  const [shown, setShown] = useState(on)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [pressed, setPressed] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [say, region] = useAnnouncer()
  const still = useStill()
  const id = useId()
  const x = useMotionValue(on ? travel : 0)
  const grow = useMotionValue(0)
  const drag = useRef<{ from: number; x0: number; moved: boolean } | null>(null)
  const skipClick = useRef(false)

  /* The track's color is a mix that follows the knob, so a slow drag fades it across. */
  const fill = useTransform(x, (v) => `color-mix(in oklab, var(--ok) ${Math.round((v / travel) * 100)}%, var(--line-2))`)
  const width = useTransform(grow, (g) => d.k + g)
  /* When it's on, the knob grows to the left, toward where it would go. */
  const left = useTransform([x, grow], ([v, g]: number[]) => PAD + v - (v / travel) * g)

  useEffect(() => { if (!pending) setShown(on) }, [on, pending])
  useEffect(() => {
    const c = animate(x, shown ? travel : 0, still ? { duration: 0 } : snap)
    return () => c.stop()
  }, [shown, travel, still, x])
  useEffect(() => {
    const c = animate(grow, pressed && !still ? d.stretch : 0, { duration: 0.16, ease: [0.32, 0.72, 0, 1] })
    return () => c.stop()
  }, [pressed, still, d.stretch, grow])

  const set = async (next: boolean) => {
    if (pending) return
    if (next === shown) { animate(x, next ? travel : 0, snap); return }
    setShown(next)
    setError('')
    /* A small tick under the thumb on phones that can. */
    navigator.vibrate?.(8)
    const result = onChange(next)
    if (!(result instanceof Promise)) return
    setPending(true)
    try {
      await result
      setPending(false)
    } catch (e) {
      const why = e instanceof Error && e.message ? e.message : 'That didn’t save'
      setPending(false)
      setShown(!next)
      setError(why)
      say(`${why}. ${label} is still ${next ? 'off' : 'on'}`)
    }
  }

  return (
    <Kit>
      <div className={cn('flex items-start gap-4', hideLabel && 'inline-flex', className)}>
        {!hideLabel && (
          <div className="min-w-0 flex-1">
            <label htmlFor={id} className={cn('block font-medium', size === 'sm' ? 'text-[13px]' : 'text-[14px]')}>{label}</label>
            {(hint || error) && (
              <Swap id={error || 'hint'} className="mt-0.5 text-[13px] leading-[18px]">
                <span id={`${id}-hint`} className={cn('text-pretty', error ? 'text-bad' : 'text-ink-3')}>{error ? `${error}. Still ${shown ? 'on' : 'off'}.` : hint}</span>
              </Swap>
            )}
          </div>
        )}
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={shown}
          aria-busy={pending || undefined}
          aria-label={hideLabel ? label : undefined}
          aria-describedby={!hideLabel && (hint || error) ? `${id}-hint` : undefined}
          onClick={() => {
            if (skipClick.current) { skipClick.current = false; return }
            void set(!shown)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); void set(e.key === 'ArrowRight') }
          }}
          onPointerDown={(e) => {
            if (e.button !== 0 || pending) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { from: e.clientX, x0: x.get(), moved: false }
            setPressed(true)
          }}
          onPointerMove={(e) => {
            const g = drag.current
            if (!g) return
            const dx = e.clientX - g.from
            if (!g.moved && Math.abs(dx) < 3) return
            if (!g.moved) { g.moved = true; setDragging(true) }
            x.set(Math.min(travel, Math.max(0, g.x0 + dx)))
          }}
          onPointerUp={() => {
            const g = drag.current
            drag.current = null
            setPressed(false)
            setDragging(false)
            if (g?.moved) {
              skipClick.current = true
              /* A drag that ends in the click's own frame still lands here, so that click is skipped once. */
              setTimeout(() => (skipClick.current = false), 0)
              void set(x.get() > travel / 2)
            }
          }}
          onPointerCancel={() => {
            drag.current = null
            setPressed(false)
            setDragging(false)
            animate(x, shown ? travel : 0, snap)
          }}
          className={cn(
            /* Centered on the label's first line, not its top. */
            'relative shrink-0 touch-none rounded-full outline-offset-[3px] select-none',
            !hideLabel && (size === 'md' ? '-mt-[3px]' : 'mt-0'),
            dragging ? 'cursor-grabbing' : pending ? 'cursor-progress' : 'cursor-pointer',
            "after:absolute after:-inset-2 after:content-['']",
          )}
          style={{ width: d.w, height: d.h }}
        >
          <motion.span aria-hidden className="absolute inset-0 rounded-full shadow-[inset_0_1px_2px_oklch(0_0_0/0.08)]" style={{ background: fill }} />
          <motion.span
            aria-hidden
            className="absolute grid place-items-center rounded-full bg-[oklch(1_0_0)] shadow-[0_0_0_0.5px_oklch(0_0_0/0.06),0_1px_2px_oklch(0_0_0/0.18),0_3px_8px_oklch(0_0_0/0.1)]"
            style={{ top: PAD, height: d.k, width, left }}
          >
            {pending && (
              <svg viewBox="0 0 16 16" className={cn('text-[oklch(0.5_0_0)] motion-safe:animate-spin motion-safe:[animation-duration:0.8s]', size === 'sm' ? 'size-2.5' : 'size-3')}>
                <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="12 26" />
              </svg>
            )}
          </motion.span>
        </button>
        {region}
      </div>
    </Kit>
  )
}

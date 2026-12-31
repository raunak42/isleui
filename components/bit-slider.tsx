'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { animate, AnimatePresence, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useId, useRef, useState, type ComponentType, type KeyboardEvent, type PointerEvent } from 'react'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { cn } from './lib/cn'
import { ease, snap } from './lib/motion'
import { useStill } from './lib/still'

type Props = {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  format?: (value: number) => string
  /**
   * `fill`: one big bar you drag anywhere on, its words changing color exactly where the fill passes.
   * `line`: a thin track and knob, with the value riding above the knob while you hold it.
   * `steps`: only the values in `marks`, and the knob is pulled to the nearest one as you drag.
   */
  kind?: 'fill' | 'line' | 'steps'
  marks?: number[]
  icon?: ComponentType<{ className?: string; strokeWidth?: number }>
  className?: string
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

export function BitSlider({ label, value, onChange, min = 0, max = 100, step = 1, format = String, kind = 'line', marks = [], icon: Icon, className }: Props) {
  const still = useStill()
  const id = useId()
  const track = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const [held, setHeld] = useState(false)
  const [focused, setFocused] = useState(false)
  const span = max - min
  const pctOf = (v: number) => (v - min) / span
  const pos = useMotionValue(pctOf(value))
  const pull = useMotionValue(0)
  const live = useRef(value)
  live.current = value

  const nearest = (raw: number) => {
    if (kind === 'steps' && marks.length) return marks.reduce((a, b) => (Math.abs(b - raw) < Math.abs(a - raw) ? b : a))
    return clamp(Math.round((raw - min) / step) * step + min, min, max)
  }
  const go = (v: number, how: 'glide' | 'now' = 'glide') => {
    if (v !== live.current) {
      onChange(v)
      /* Stops click under the thumb on phones that can. */
      if (kind === 'steps') navigator.vibrate?.(4)
    }
    if (how === 'now' || still) pos.set(pctOf(v))
    else animate(pos, pctOf(v), snap)
  }

  /* Changes from outside glide too. While held, the hand leads. */
  useEffect(() => { if (!held) animate(pos, pctOf(value), still ? { duration: 0 } : snap) }, [value]) // eslint-disable-line react-hooks/exhaustive-deps

  const read = (clientX: number) => {
    const r = track.current!.getBoundingClientRect()
    const over = clientX < r.left ? clientX - r.left : clientX > r.right ? clientX - r.right : 0
    return { p: clamp((clientX - r.left) / r.width, 0, 1), over, width: r.width }
  }
  const follow = (e: PointerEvent) => {
    const { p, over, width } = read(e.clientX)
    const v = nearest(min + p * span)
    if (kind === 'steps') go(v)
    else {
      if (v !== live.current) onChange(v)
      pos.set(p)
    }
    /* Past either end the bar gives a little, less the further you pull, like something with real stretch. */
    if (kind === 'fill' && !still) pull.set(Math.sign(over) * 14 * (1 - 1 / (Math.abs(over) / 90 + 1)) * (width > 0 ? 1 : 0))
  }
  const down = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setHeld(true)
    /* Pressing the track hands the keys to the knob, so arrows carry on from there. */
    knob.current?.focus({ preventScroll: true })
    const { p } = read(e.clientX)
    const v = nearest(min + p * span)
    /* The first touch glides to the spot instead of teleporting. */
    go(v)
  }
  const move = (e: PointerEvent) => { if (held) follow(e) }
  const up = () => {
    if (!held) return
    setHeld(false)
    animate(pos, pctOf(live.current), still ? { duration: 0 } : snap)
    animate(pull, 0, still ? { duration: 0 } : { type: 'spring', visualDuration: 0.3, bounce: 0.15 })
  }
  const key = (e: KeyboardEvent) => {
    const big = Math.max(step, Math.round(span / 10 / step) * step)
    let v: number | null = null
    if (kind === 'steps' && marks.length) {
      const i = marks.indexOf(nearest(value))
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v = marks[Math.min(marks.length - 1, i + 1)]
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v = marks[Math.max(0, i - 1)]
      if (e.key === 'Home') v = marks[0]
      if (e.key === 'End') v = marks[marks.length - 1]
    } else {
      const by = e.shiftKey ? big : step
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v = value + by
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v = value - by
      if (e.key === 'PageUp') v = value + big
      if (e.key === 'PageDown') v = value - big
      if (e.key === 'Home') v = min
      if (e.key === 'End') v = max
    }
    if (v === null) return
    e.preventDefault()
    go(clamp(nearest(v), min, max))
  }

  const left = useTransform(pos, (p) => `${p * 100}%`)
  const clip = useTransform(pos, (p) => `inset(0 ${(1 - p) * 100}% 0 0)`)
  const stretchX = useTransform(pull, (v) => 1 + Math.abs(v) / 320)
  const squashY = useTransform(pull, (v) => 1 - Math.abs(v) / 520)
  const origin = useTransform(pull, (v) => (v < 0 ? 1 : 0))

  const text = format(value)
  const aria = {
    role: 'slider' as const,
    tabIndex: 0,
    'aria-valuemin': kind === 'steps' && marks.length ? marks[0] : min,
    'aria-valuemax': kind === 'steps' && marks.length ? marks[marks.length - 1] : max,
    'aria-valuenow': value,
    'aria-valuetext': text,
    onKeyDown: key,
    onFocus: (e: React.FocusEvent<HTMLElement>) => setFocused(e.currentTarget.matches(':focus-visible')),
    onBlur: () => setFocused(false),
  }

  if (kind === 'fill') {
    const inner = (tone: string) => (
      <span className={cn('flex h-full items-center gap-2.5 px-4', tone)}>
        {Icon && <Icon className="size-[18px] shrink-0" strokeWidth={2} />}
        <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
        <RollingNumber value={text} instant={held} className="font-medium" />
      </span>
    )
    return (
      <Kit>
        <motion.div
          ref={track}
          {...aria}
          aria-label={label}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          style={{ scaleX: stretchX, scaleY: squashY, originX: origin }}
          className={cn('relative h-12 w-full touch-none overflow-hidden rounded-[14px] bg-sunken text-[14px] shadow-[inset_0_0_0_1px_var(--line)] select-none', held ? 'cursor-grabbing' : 'cursor-pointer', className)}
        >
          <span aria-hidden className="absolute inset-0">{inner('text-ink-2')}</span>
          {/* The same words on the fill, cut to it, so they turn light exactly where it reaches. */}
          <motion.span aria-hidden className="absolute inset-0 bg-ink" style={{ clipPath: clip }}>{inner('text-surface')}</motion.span>
        </motion.div>
      </Kit>
    )
  }

  /* The ends are already plain to see, so only the stops between get a dot. */
  const shownMarks = kind === 'steps' ? marks.slice(1, -1) : []
  return (
    <Kit>
      <div className={cn('w-full select-none', className)}>
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <span id={`${id}-l`} className="text-[14px] font-medium">{label}</span>
          <RollingNumber value={text} instant={held && kind !== 'steps'} className="text-[14px] text-ink-2" />
        </div>
        <div
          className={cn('relative -mx-2.5 touch-none px-2.5 py-2', held ? 'cursor-grabbing' : 'cursor-pointer')}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <div ref={track} className="relative h-1.5 rounded-full bg-line-2">
            <motion.div className="absolute inset-y-0 left-0 rounded-full bg-ink" style={{ width: left }} />
            {shownMarks.map((m) => (
              <MarkDot key={m} at={pctOf(m)} pos={pos} />
            ))}
            <motion.div
              ref={knob}
              {...aria}
              aria-labelledby={`${id}-l`}
              className={cn('absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[oklch(1_0_0)] shadow-[0_0_0_0.5px_oklch(0_0_0/0.08),0_1px_2px_oklch(0_0_0/0.2),0_3px_8px_oklch(0_0_0/0.1)] transition-[scale] duration-150 ease-out', held ? 'scale-110 cursor-grabbing motion-reduce:scale-100' : 'cursor-grab')}
              style={{ left }}
            >
              <AnimatePresence>
                {kind === 'line' && (held || focused) && (
                  <motion.span
                    aria-hidden
                    className="nums pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 rounded-lg bg-ink px-2 py-1 text-[12.5px] leading-4 font-medium whitespace-nowrap text-surface shadow-2"
                    initial={still ? { opacity: 0, x: '-50%' } : { opacity: 0, y: 4, scale: 0.9, x: '-50%' }}
                    animate={{ opacity: 1, y: 0, scale: 1, x: '-50%', transition: { duration: 0.16, ease } }}
                    exit={{ opacity: 0, y: still ? 0 : 2, scale: still ? 1 : 0.95, x: '-50%', transition: { duration: 0.1, ease } }}
                    style={{ originY: 1 }}
                  >
                    {text}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
          {kind === 'steps' && (
            <div aria-hidden className="relative mt-3 h-4">
              {marks.map((m, i) => (
                <span
                  key={m}
                  className={cn('nums absolute top-0 text-[12px] leading-4 whitespace-nowrap transition-colors duration-150', m === value ? 'font-medium text-ink' : 'text-ink-3', i === 0 ? '' : i === marks.length - 1 ? '-translate-x-full' : '-translate-x-1/2')}
                  style={{ left: `${pctOf(m) * 100}%` }}
                >
                  {format(m)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </Kit>
  )
}

/* Stops sit on the track and turn light once the fill passes them. */
function MarkDot({ at, pos }: { at: number; pos: ReturnType<typeof useMotionValue<number>> }) {
  const passed = useTransform(pos, (p) => (p >= at - 0.001 ? 'var(--surface)' : 'var(--ink-3)'))
  return <motion.span aria-hidden className="absolute top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70" style={{ left: `${at * 100}%`, background: passed }} />
}

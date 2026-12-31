'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from './lib/cn'
import { Kit } from './ui/kit'
import { clamp } from './lib/format'
import { useStill } from './lib/still'

type Props = {
  label: string
  /** How much shows at each stop, in pixels, or as a share of the height when 1 or less. Smallest first. */
  stops: number[]
  stop: number
  onStop: (index: number) => void
  /** Always in view. This is also the part you drag. */
  header: ReactNode
  children: ReactNode | ((open: MotionValue<number>) => ReactNode)
  /** What sits behind it. It dims as the sheet covers it. */
  behind: ReactNode
  className?: string
}

/** Follows your finger exactly, then lands where the throw was heading rather than at the nearest stop. */
export function Sheet({ label, stops, stop, onStop, header, children, behind, className }: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)
  const y = useMotionValue(9999)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const drag = useRef<{ at: number; y: number; moved: boolean; trail: { t: number; y: number }[] } | null>(null)
  const [held, setHeld] = useState(false)
  const still = useStill()

  const spots = stops.map((s) => height - (s <= 1 ? s * height : Math.min(s, height)))
  const top = spots.at(-1) ?? 0
  const bottom = spots[0] ?? 0
  const full = stop === stops.length - 1
  const open = useTransform(y, (v) => (bottom === top ? 0 : clamp((bottom - v) / (bottom - top), 0, 1)))
  const dim = useTransform(open, [0.35, 1], [0, 0.34])

  useLayoutEffect(() => {
    /* Measured before the first frame, so it never shows at the wrong size. */
    setHeight(stage.current!.clientHeight)
    const seen = new ResizeObserver(([e]) => setHeight(e.contentRect.height))
    seen.observe(stage.current!)
    return () => seen.disconnect()
  }, [])
  const go = (index: number, velocity = 0) => {
    run.current?.stop()
    run.current = animate(y, spots[index], still ? { duration: 0 } : { type: 'spring', visualDuration: 0.3, bounce: 0, velocity })
    if (index !== stops.length - 1 && content.current) content.current.scrollTop = 0
  }
  const ready = useRef(false)
  useEffect(() => {
    if (!height || drag.current) return
    if (!ready.current) { ready.current = true; y.jump(spots[stop]) } else go(stop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stop, height])

  /* Timed by when the finger moved, not when the page got round to it, so a busy page still feels the throw. */
  const start = (clientY: number, now: number) => {
    run.current?.stop()
    drag.current = { at: clientY, y: y.get(), moved: false, trail: [{ t: now, y: clientY }] }
  }
  const pull = (clientY: number, now: number) => {
    const d = drag.current
    if (!d) return false
    if (!d.moved) {
      if (Math.abs(clientY - d.at) < 4) return false
      d.moved = true
      d.at += Math.sign(clientY - d.at) * 4
      setHeld(true)
    }
    d.trail = [...d.trail.filter((p) => now - p.t < 80), { t: now, y: clientY }]
    const to = d.y + clientY - d.at
    /* Past either end it gives a little, less the further you go. */
    const past = to < top ? top - to : to > bottom ? to - bottom : 0
    const give = (past * 60) / (past + 120)
    y.set(to < top ? top - give : to > bottom ? bottom + give : to)
    return true
  }
  const drop = (now: number) => {
    const d = drag.current
    drag.current = null
    setHeld(false)
    if (!d) return false
    if (!d.moved) { if (y.get() !== spots[stop]) go(stop); return false }
    const [a, b] = [d.trail[0], d.trail.at(-1)!]
    const past = (y.get() < top && b.y < a.y) || (y.get() > bottom && b.y > a.y)
    /* A twitch isn't a throw, and past either end there's nowhere left to throw it. */
    const v = now - b.t > 60 || Math.abs(b.y - d.at) < 16 || past ? 0 : clamp(((b.y - a.y) / Math.max(8, b.t - a.t)) * 1000, -4000, 4000)
    const aim = y.get() + v * 0.16
    const to = spots.reduce((best, s, i) => (Math.abs(s - aim) < Math.abs(spots[best] - aim) ? i : best), 0)
    go(to, v)
    if (to !== stop) onStop(to)
    return true
  }
  const live = useRef({ start, pull, drop, full })
  useLayoutEffect(() => { live.current = { start, pull, drop, full } })

  /* Fully open, the content scrolls on its own. Pull down from its very top and the sheet takes over. */
  useEffect(() => {
    const el = content.current!
    let from: { x: number; y: number } | null = null
    let mine = false
    const down = (e: TouchEvent) => { from = { x: e.touches[0].clientX, y: e.touches[0].clientY }; mine = false }
    const slide = (e: TouchEvent) => {
      if (!live.current.full || !from) return
      const t = e.touches[0]
      const dy = t.clientY - from.y
      if (!mine && el.scrollTop <= 0 && dy > 5 && dy > Math.abs(t.clientX - from.x)) { mine = true; live.current.start(t.clientY, e.timeStamp) }
      if (mine) { e.preventDefault(); live.current.pull(t.clientY, e.timeStamp) }
    }
    const up = (e: TouchEvent) => { if (mine) live.current.drop(e.timeStamp); from = null; mine = false }
    el.addEventListener('touchstart', down, { passive: true })
    el.addEventListener('touchmove', slide, { passive: false })
    el.addEventListener('touchend', up)
    el.addEventListener('touchcancel', up)
    return () => { el.removeEventListener('touchstart', down); el.removeEventListener('touchmove', slide); el.removeEventListener('touchend', up); el.removeEventListener('touchcancel', up) }
  }, [])

  const hand = {
    onPointerDown: (e: React.PointerEvent) => { if (e.button === 0) start(e.clientY, e.timeStamp) },
    onPointerMove: (e: React.PointerEvent) => {
      const was = drag.current?.moved
      if (pull(e.clientY, e.timeStamp) && !was) e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerUp: (e: React.PointerEvent) => drop(e.timeStamp),
    onPointerCancel: (e: React.PointerEvent) => drop(e.timeStamp),
    onLostPointerCapture: (e: React.PointerEvent) => drag.current && drop(e.timeStamp),
  }

  return (
    <Kit>
      <div
        ref={stage}
        className={cn('relative overflow-clip', className)}
        onKeyDown={(e) => { if (e.key === 'Escape' && stop > 0) { e.preventDefault(); onStop(0) } }}
      >
        <div className="absolute inset-0" inert={full}>{behind}</div>
        <motion.div aria-hidden style={{ opacity: dim, pointerEvents: full ? 'auto' : 'none' }} onClick={() => onStop(Math.max(0, stops.length - 2))} className="absolute inset-0 bg-[oklch(0.2_0.018_245)]" />
        <motion.section
          aria-label={label}
          style={{ y, height: height ? height - top : '100%' }}
          className="absolute inset-x-0 top-0 flex flex-col rounded-t-[20px] bg-surface shadow-3 after:absolute after:inset-x-0 after:top-full after:h-24 after:bg-surface"
        >
          <div {...hand} className={cn('shrink-0 touch-none select-none', held ? 'cursor-grabbing' : 'cursor-grab')}>
            <button
              type="button"
              role="slider"
              aria-label={`${label} size`}
              aria-orientation="vertical"
              aria-valuemin={0}
              aria-valuemax={stops.length - 1}
              aria-valuenow={stop}
              aria-valuetext={stop === 0 ? 'Small' : full ? 'Full' : 'Half'}
              onKeyDown={(e) => {
                const by = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
                if (!by) return
                e.preventDefault()
                onStop(clamp(stop + by, 0, stops.length - 1))
              }}
              onClick={() => onStop(full ? 0 : stop + 1)}
              className="mx-auto grid h-6 w-16 cursor-inherit place-items-center rounded-lg"
            >
              <span className={cn('h-1 rounded-full transition-[width,background-color] duration-150 ease-out', held ? 'w-12 bg-live-line' : 'w-9 bg-line-2')} />
            </button>
            {header}
          </div>
          <div
            ref={content}
            /* Out of sight when small, so the keyboard shouldn't wander into it. */
            inert={stop === 0}
            {...(full ? {} : hand)}
            onWheel={(e) => { if (!full && e.deltaY > 8) onStop(stops.length - 1) }}
            className={cn('min-h-0 flex-1 pt-1', full ? 'overflow-y-auto overscroll-contain' : 'touch-none overflow-hidden')}
          >
            {typeof children === 'function' ? children(open) : children}
          </div>
        </motion.section>
      </div>
    </Kit>
  )
}

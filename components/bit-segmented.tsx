'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useLayoutEffect, useRef, useState, type ComponentType, type KeyboardEvent, type PointerEvent } from 'react'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { useStill } from './lib/still'

type Option<T extends string> = { value: T; label: string; icon?: ComponentType<{ className?: string; strokeWidth?: number }>; count?: number }
type Props<T extends string> = {
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
  /** What the choice is about, for screen readers: "Calendar range". */
  label: string
  size?: 'md' | 'sm'
  /** Icons only. Labels stay as the names screen readers hear and as tooltips. */
  iconOnly?: boolean
  /** Stretch to fill the row, segments sharing it equally. */
  full?: boolean
  className?: string
}

/* The edge in front moves first and the one behind follows, so the pill leans into where it's going. */
const lead = { type: 'spring', visualDuration: 0.22, bounce: 0 } as const
const trail = { type: 'spring', visualDuration: 0.34, bounce: 0 } as const

/**
 * Press and slide across to choose, like the ones in your phone's settings. The words
 * change color exactly where the pill covers them, not all at once when it arrives,
 * because the pill carries a second, darker copy of them cut to its own shape.
 */
export function BitSegmented<T extends string>({ options, value, onChange, label, size = 'md', iconOnly, full, className }: Props<T>) {
  const still = useStill()
  const box = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLButtonElement | null)[]>([])
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  const [pressed, setPressed] = useState(false)
  const held = useRef(false)
  const l = useMotionValue(0)
  const r = useMotionValue(0)
  const placed = useRef(false)
  const at = options.findIndex((o) => o.value === value)
  const target = hover ?? at

  const clip = useTransform([l, r], ([a, b]: number[]) => `inset(0 ${Math.max(0, width - b)}px 0 ${a}px round ${size === 'sm' ? 7 : 8}px)`)
  const pillW = useTransform([l, r], ([a, b]: number[]) => b - a)

  const aim = useRef(target)
  aim.current = target

  /* Glides to a new choice. The first placement is instant, so nothing slides in on load. */
  useLayoutEffect(() => {
    const el = box.current
    const b = items.current[target]
    if (!el || !b) return
    setWidth(el.offsetWidth)
    const a0 = b.offsetLeft, b0 = b.offsetLeft + b.offsetWidth
    if (!placed.current || still) { l.jump(a0); r.jump(b0); placed.current = true; return }
    const right = a0 > l.get()
    animate(l, a0, right ? trail : lead)
    animate(r, b0, right ? lead : trail)
  }, [target, still, l, r])

  /* When the box itself changes size (fonts arriving, a phone turning), the pill just follows, no glide. */
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    let last = el.offsetWidth
    const ro = new ResizeObserver(() => {
      if (el.offsetWidth === last) return
      last = el.offsetWidth
      setWidth(last)
      const b = items.current[aim.current]
      if (b) { l.jump(b.offsetLeft); r.jump(b.offsetLeft + b.offsetWidth) }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [l, r])

  const indexAt = (clientX: number) => {
    let best = at
    items.current.forEach((b, i) => {
      if (!b) return
      const rect = b.getBoundingClientRect()
      if (clientX >= rect.left && clientX <= rect.right) best = i
    })
    return best
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    held.current = true
    setPressed(true)
    setHover(indexAt(e.clientX))
  }
  const move = (e: PointerEvent) => { if (held.current) setHover(indexAt(e.clientX)) }
  const up = (e: PointerEvent, cancel?: boolean) => {
    if (!held.current) return
    held.current = false
    setPressed(false)
    const i = indexAt(e.clientX)
    setHover(null)
    if (!cancel && options[i] && options[i].value !== value) {
      onChange(options[i].value)
      navigator.vibrate?.(6)
    }
    items.current[cancel ? at : i]?.focus({ preventScroll: true })
  }
  const key = (e: KeyboardEvent) => {
    const n = options.length
    let i: number | null = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') i = (at + 1) % n
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') i = (at - 1 + n) % n
    if (e.key === 'Home') i = 0
    if (e.key === 'End') i = n - 1
    if (i === null) return
    e.preventDefault()
    onChange(options[i].value)
    items.current[i]?.focus()
  }

  const row = (on: boolean) =>
    options.map((o, i) => {
      const Icon = o.icon
      const active = on || i === target
      return (
        <span key={o.value} className={cn('flex min-w-0 items-center justify-center gap-1.5', full && 'flex-1', size === 'sm' ? (iconOnly ? 'h-7 w-8' : 'h-7 px-2.5') : iconOnly ? 'h-8 w-10' : 'h-8 px-3.5')}>
          {Icon && <Icon className={size === 'sm' ? 'size-[15px]' : 'size-4'} strokeWidth={2} />}
          {!iconOnly && <span className="truncate">{o.label}</span>}
          {o.count !== undefined && !iconOnly && (
            <span className={cn('nums rounded-full px-1.5 text-[11.5px] leading-[18px] transition-colors duration-150', active ? 'bg-sunken text-ink-2' : 'bg-line text-ink-3')}>{o.count}</span>
          )}
        </span>
      )
    })

  return (
    <Kit>
      <div
        ref={box}
        role="radiogroup"
        aria-label={label}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={(e) => up(e)}
        onPointerCancel={(e) => up(e, true)}
        onKeyDown={key}
        className={cn(
          'relative isolate flex touch-none rounded-[11px] bg-sunken p-1 font-medium shadow-[inset_0_0_0_1px_var(--line)] select-none',
          full ? 'w-full' : 'w-fit max-w-full',
          size === 'sm' ? 'rounded-[10px] p-[3px] text-[12.5px]' : 'text-[13.5px]',
          className,
        )}
      >
        {/* The pill. */}
        <motion.span
          aria-hidden
          className={cn('absolute rounded-lg bg-raised shadow-1 transition-[scale] duration-150 ease-out', size === 'sm' ? 'inset-y-[3px] rounded-[7px]' : 'inset-y-1', pressed && hover === at && 'scale-[0.97] motion-reduce:scale-100')}
          style={{ left: l, width: pillW }}
        />
        {/* What you click and Tab to: plain radio buttons, see-through, over the two drawn layers. */}
        {options.map((o, i) => (
          <button
            key={o.value}
            ref={(el) => { items.current[i] = el }}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            aria-label={o.count !== undefined ? `${o.label}, ${o.count}` : o.label}
            title={iconOnly ? o.label : undefined}
            tabIndex={o.value === value ? 0 : -1}
            onClick={(e) => { if (e.detail === 0) onChange(o.value) }}
            className={cn('relative z-[2] rounded-lg text-transparent outline-offset-0', full && 'flex-1', size === 'sm' && 'rounded-[7px]')}
          >
            <span className="invisible flex">{row(false)[i]}</span>
          </button>
        ))}
        {/* The words twice: quiet underneath, full strength on top, cut to the pill. */}
        <span aria-hidden className="pointer-events-none absolute inset-1 z-[1] flex text-ink-3 data-[sm=true]:inset-[3px]" data-sm={size === 'sm'}>{row(false)}</span>
        <motion.span aria-hidden className="pointer-events-none absolute inset-0 z-[1] flex p-1 text-ink data-[sm=true]:p-[3px]" data-sm={size === 'sm'} style={{ clipPath: clip }}>{row(true)}</motion.span>
      </div>
    </Kit>
  )
}

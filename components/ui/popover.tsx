// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { cn } from '../lib/cn'
import { clamp } from '../lib/format'
import { enter, exit } from '../lib/motion'

type Props = {
  /** The element it hangs from, or a spot on screen for a right-click. */
  anchor: RefObject<HTMLElement | null> | { x: number; y: number }
  open: boolean
  onClose: (why: 'escape' | 'outside') => void
  children: ReactNode
  side?: 'below' | 'beside'
  align?: 'start' | 'end'
  gap?: number
  /** As wide as what it hangs from. */
  match?: boolean
  className?: string
  panel?: RefObject<HTMLDivElement | null>
}

export function Popover({ open, ...props }: Props) {
  return <AnimatePresence>{open && <Panel key="panel" {...props} />}</AnimatePresence>
}

/** Uses the browser's top layer, so no parent can clip it and no z-index can cover it. */
function Panel({ anchor, onClose, children, side = 'below', align = 'start', gap = 6, match, className, panel }: Omit<Props, 'open'>) {
  const own = useRef<HTMLDivElement>(null)
  const box = panel ?? own
  const close = useRef(onClose)
  useLayoutEffect(() => { close.current = onClose })

  useLayoutEffect(() => {
    const el = box.current!
    el.showPopover()
    const place = () => {
      const a = 'x' in anchor ? new DOMRect(anchor.x, anchor.y, 0, 0) : anchor.current?.getBoundingClientRect()
      if (!a) return
      if (match) el.style.width = `${a.width}px`
      const w = el.offsetWidth
      const h = el.offsetHeight
      const vw = document.documentElement.clientWidth
      const vh = window.innerHeight
      let x: number, y: number, origin: string
      if (side === 'beside') {
        const right = a.right + gap + w <= vw - 8 || a.left - gap - w < 8
        x = right ? a.right + gap : a.left - gap - w
        y = clamp(a.top - 5, 8, Math.max(8, vh - h - 8))
        origin = `${right ? '0' : '100%'} ${clamp(a.top + a.height / 2 - y, 0, h)}px`
      } else {
        const up = a.bottom + gap + h > vh - 8 && a.top - gap - h > 8
        x = align === 'end' ? a.right - w : a.left
        y = up ? a.top - gap - h : a.bottom + gap
        origin = `${align === 'end' ? '100%' : '0'} ${up ? '100%' : '0'}`
      }
      el.style.left = `${clamp(x, 8, Math.max(8, vw - w - 8))}px`
      el.style.top = `${y}px`
      el.style.transformOrigin = origin
    }
    place()
    const resized = new ResizeObserver(place)
    resized.observe(el)
    if (!('x' in anchor) && anchor.current) resized.observe(anchor.current)
    addEventListener('scroll', place, { capture: true, passive: true })
    addEventListener('resize', place)
    return () => {
      resized.disconnect()
      removeEventListener('scroll', place, { capture: true })
      removeEventListener('resize', place)
    }
  }, [anchor, side, align, gap, match, box])

  useEffect(() => {
    const press = (e: PointerEvent) => {
      const at = e.target as Node
      if (box.current?.contains(at) || (!('x' in anchor) && anchor.current?.contains(at))) return
      close.current('outside')
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      e.preventDefault()
      close.current('escape')
    }
    document.addEventListener('pointerdown', press, true)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', press, true)
      document.removeEventListener('keydown', key)
    }
  }, [anchor, box])

  return (
    <motion.div
      ref={box}
      popover="manual"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1, transition: enter }}
      exit={{ opacity: 0, transition: exit, pointerEvents: 'none' }}
      className={cn('fixed inset-auto m-0 overflow-visible rounded-xl bg-raised p-0 text-ink shadow-3 outline-none', className)}
    >
      {children}
    </motion.div>
  )
}

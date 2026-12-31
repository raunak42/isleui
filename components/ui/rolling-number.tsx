// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useLayoutEffect, useRef } from 'react'
import { cn } from '../lib/cn'
import { useStill } from '../lib/still'

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const number = (s: string) => Number(s.replace(/[^\d.]/g, ''))

/**
 * Only the digits that changed move, all in the same direction: up when the
 * value grows, down when it shrinks. Changes that arrive in quick succession
 * (dragging, a held arrow key) show at once, so the number never lags behind.
 */
export function RollingNumber({ value, instant, className }: { value: string; instant?: boolean; className?: string }) {
  const slots = useRef<HTMLSpanElement>(null)
  const last = useRef({ value, at: -Infinity })
  const still = useStill()

  useLayoutEffect(() => {
    const was = last.current
    if (was.value === value || !slots.current) return
    const now = performance.now()
    last.current = { value, at: now }
    const quick = instant || still || now - was.at < 160
    const by = number(value) >= number(was.value) ? 40 : -40
    /* Money lines up from the right. "8h" to "9h 30m" lines up from the left. */
    const shift = /[a-z]/i.test(value) ? 0 : was.value.length - value.length

    ;[...slots.current.children].forEach((slot, i) => {
      const [fresh, old] = slot.children as unknown as HTMLElement[]
      for (const el of [fresh, old]) el.getAnimations().forEach((a) => a.cancel())
      const before = was.value[i + shift] ?? ''
      if (quick || before === value[i]) return
      old.textContent = before
      old.animate([{ opacity: 1 }, { opacity: 0, transform: `translateY(${-by}%)` }], { duration: 140, easing: EASE })
      fresh.animate([{ opacity: 0, transform: `translateY(${by}%)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE })
    })
  }, [value, instant, still])

  return (
    <span className={cn('nums inline-flex whitespace-pre', className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden ref={slots} className="inline-flex">
        {[...value].map((char, i) => (
          <span key={value.length - i} className="relative">
            <span className="inline-block">{char}</span>
            {/* Filled in by the effect above. Invisible except while it fades out. */}
            <span className="absolute inset-0 text-center opacity-0" />
          </span>
        ))}
      </span>
    </span>
  )
}

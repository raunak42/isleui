// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion, useMotionValue, animate } from 'motion/react'
import { useLayoutEffect, useRef } from 'react'
import { cn } from '../lib/cn'
import { exit } from '../lib/motion'
import { useStill } from '../lib/still'

/** One surface that changes size to fit whatever is in it. The outside springs, the inside crossfades, and text never stretches. */
export function Morph({ id, children, className, from = 'left', time = 0.34, block }: { id: string; children: React.ReactNode; className?: string; from?: 'left' | 'center'; time?: number; /** Fills the width it's given and only changes height. */ block?: boolean }) {
  const width = useMotionValue<number | string>('auto')
  const height = useMotionValue<number | string>('auto')
  const still = useStill()
  const inner = useRef<HTMLDivElement>(null)
  const ready = useRef(false)
  useLayoutEffect(() => {
    const el = inner.current!
    const fit = () => {
      const [w, h] = [el.offsetWidth, el.offsetHeight]
      if (!ready.current || still) { width.set(w); height.set(h); ready.current = true; return }
      animate(width, w, { type: 'spring', visualDuration: time, bounce: 0.12 })
      animate(height, h, { type: 'spring', visualDuration: time, bounce: 0 })
    }
    fit()
    const seen = new ResizeObserver(fit)
    seen.observe(el)
    return () => seen.disconnect()
  }, [id, still, time, width, height])
  return (
    <motion.div style={block ? { height } : { width, height }} className={cn('relative max-w-full overflow-hidden', className)}>
      <AnimatePresence initial={false}>
        <motion.div
          key={id}
          ref={(el) => { if (el) inner.current = el }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.2, delay: 0.09 } }}
          exit={{ opacity: 0, transition: exit, pointerEvents: 'none' }}
          className={cn('absolute top-0', block ? 'w-full' : 'w-max', from === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0')}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  )
}

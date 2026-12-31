// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { cn } from '../lib/cn'
import { enter, exit } from '../lib/motion'

/** Crossfades one thing into another in the same spot. Nothing slides, because nothing moved. */
export function Swap({ id, children, align = 'start', className }: { id: string; children: React.ReactNode; align?: 'start' | 'center' | 'end'; className?: string }) {
  return (
    <span className={cn('grid', align === 'end' ? 'justify-items-end' : align === 'center' ? 'justify-items-center' : 'justify-items-start', className)}>
      <AnimatePresence initial={false}>
        <motion.span
          key={id}
          className="[grid-area:1/1]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { ...enter, delay: 0.05 } }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: exit }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

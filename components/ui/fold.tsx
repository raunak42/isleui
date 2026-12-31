// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { motion } from 'motion/react'
import { cn } from '../lib/cn'
import { exit, fold } from '../lib/motion'

/** Opens to its content's height. Use inside AnimatePresence. flow-root keeps the content's margins inside, or they'd appear all at once. */
export function Fold({ children, bleed }: { children: React.ReactNode; /** Room at the sides so shadows and focus rings aren’t cut off. */ bleed?: boolean }) {
  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1, transition: { height: fold, opacity: { ...fold, delay: 0.04 } } }}
      exit={{ height: 0, opacity: 0, transition: { height: fold, opacity: exit } }}
      className={cn('flow-root overflow-clip', bleed && '-mx-3 px-3')}
    >
      {children}
    </motion.div>
  )
}

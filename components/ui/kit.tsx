// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'

/**
 * Carries the colors, text size and motion settings with a component, so it looks
 * right in any page. It has no box of its own (`display: contents`), so it can't
 * change your layout. `theme` holds it to one, whatever the page is doing.
 */
export function Kit({ children, theme }: { children: ReactNode; theme?: 'light' | 'dark' }) {
  return <MotionConfig reducedMotion="user"><div data-theme={theme} className="isle contents">{children}</div></MotionConfig>
}

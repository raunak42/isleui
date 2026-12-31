// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import type { Transition } from 'motion/react'

/** One curve everywhere (also --ease-out in the CSS). Starts promptly, lands softly, never overshoots. */
export const ease = [0.32, 0.72, 0, 1] as const

/** Things let go of near where they belong. */
export const snap: Transition = { type: 'spring', visualDuration: 0.18, bounce: 0 }
/** Things that travel. */
export const move: Transition = { type: 'spring', visualDuration: 0.26, bounce: 0 }
/**
 * Opening and closing share one length and one curve. When one part closes
 * while another opens, the height between them moves in a straight line
 * instead of dipping and coming back. It eases in a little too, because a
 * whole card changing height at full speed from the first frame looks like a jump.
 */
export const fold: Transition = { duration: 0.28, ease: [0.35, 0.15, 0.15, 1] }
export const enter: Transition = { duration: 0.18, ease }
/** Exits are quicker than entrances: the decision has already been made. */
export const exit: Transition = { duration: 0.12, ease }

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { forwardRef, type HTMLAttributes } from 'react'

/** A button that wraps like words do. A real button is one solid box, so it can't break across lines in a sentence. */
export const Phrase = forwardRef<HTMLSpanElement, HTMLAttributes<HTMLSpanElement> & { disabled?: boolean; onPress: () => void }>(({ disabled, onPress, ...rest }, ref) => (
  <span
    ref={ref}
    role="button"
    tabIndex={disabled ? -1 : 0}
    aria-disabled={disabled || undefined}
    onClick={() => !disabled && onPress()}
    onKeyDown={(e) => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onPress() } }}
    {...rest}
  />
))

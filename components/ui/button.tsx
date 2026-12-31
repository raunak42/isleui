// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '../lib/cn'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'solid' | 'soft' | 'ghost'
  size?: 'sm' | 'md' | 'icon'
  ref?: Ref<HTMLButtonElement>
}

export function Button({ variant = 'soft', size = 'md', className, type = 'button', ...props }: Props) {
  return (
    <button
      type={type}
      className={cn(
        'press inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap font-medium select-none disabled:opacity-45',
        size === 'md' && 'h-8 rounded-lg px-3 text-[13px]',
        size === 'sm' && 'hit h-7 rounded-md px-2 text-[12.5px]',
        size === 'icon' && 'hit size-7 rounded-md',
        variant === 'solid' && 'bg-ink text-surface hover:bg-ink/88',
        variant === 'soft' && 'bg-raised text-ink shadow-1 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)]',
        variant === 'ghost' && 'text-ink-2 hover:bg-hover hover:text-ink',
        className,
      )}
      {...props}
    />
  )
}
